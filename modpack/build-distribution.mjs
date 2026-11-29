#!/usr/bin/env node
// Builds distribution.json (the file every launcher downloads on start-up) from modpack.json.
//
//   node modpack/build-distribution.mjs            -> writes modpack/distribution.json
//
// It looks up each mod on Modrinth, picks the newest release for the pinned Minecraft
// version + Fabric, and links straight to Modrinth's CDN (nothing is re-hosted). Required
// dependencies of those mods are added automatically. Fabric loader libraries come from
// the official Fabric meta/maven. Each file is downloaded once to record its size and MD5,
// which the launcher uses to verify downloads.
// Needs Node 22+ (built-in fetch). No npm packages.

import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const cfg = JSON.parse(await readFile(join(here, 'modpack.json'), 'utf8'))
const MC = cfg.minecraftVersion
const LOADER = cfg.fabricLoaderVersion
const UA = { 'User-Agent': 'galaxy-smp-launcher-modpack-builder/1.0 (github.com/fresh-1/minecraft-client-)' }

async function getJson(url) {
    for (let attempt = 1; ; attempt++) {
        const res = await fetch(url, { headers: UA })
        if (res.ok) return res.json()
        if (attempt >= 4 || (res.status < 500 && res.status !== 429)) throw new Error(`${res.status} ${url}`)
        await new Promise(r => setTimeout(r, 1500 * attempt))
    }
}

async function fileInfo(url) {
    for (let attempt = 1; ; attempt++) {
        const res = await fetch(url, { headers: UA })
        if (res.ok) {
            const buf = Buffer.from(await res.arrayBuffer())
            return { buf, size: buf.length, MD5: createHash('md5').update(buf).digest('hex') }
        }
        if (attempt >= 4 || (res.status < 500 && res.status !== 429)) throw new Error(`${res.status} ${url}`)
        await new Promise(r => setTimeout(r, 1500 * attempt))
    }
}

function mavenPath(name, ext = 'jar') {
    const [group, artifact, version, classifier] = name.split(':')
    const file = `${artifact}-${version}${classifier ? '-' + classifier : ''}.${ext}`
    return `${group.replace(/\./g, '/')}/${artifact}/${version}/${file}`
}

// ---------- Fabric loader ----------
async function fabricModule() {
    const profileUrl = `https://meta.fabricmc.net/v2/versions/loader/${MC}/${LOADER}/profile/json`
    const profile = await fileInfo(profileUrl)
    const json = JSON.parse(profile.buf.toString('utf8'))
    const libs = []
    let loader = null
    for (const lib of json.libraries) {
        const url = lib.url.replace(/\/?$/, '/') + mavenPath(lib.name)
        const info = await fileInfo(url)
        const mod = {
            id: lib.name,
            name: `Fabric (${lib.name.split(':')[1]})`,
            type: 'Library',
            artifact: { size: info.size, MD5: info.MD5, url }
        }
        if (lib.name.startsWith('net.fabricmc:fabric-loader:')) loader = mod
        else libs.push(mod)
    }
    if (!loader) throw new Error('fabric-loader missing from Fabric profile')
    loader.type = 'Fabric'
    loader.name = `Fabric Loader ${LOADER}`
    loader.subModules = [
        {
            id: json.id,
            name: 'Fabric (version.json)',
            type: 'VersionManifest',
            artifact: { size: profile.size, MD5: profile.MD5, url: profileUrl }
        },
        ...libs
    ]
    return loader
}

// ---------- Mods from Modrinth ----------
async function bestVersion(slugOrId) {
    const q = `loaders=${encodeURIComponent('["fabric"]')}&game_versions=${encodeURIComponent(JSON.stringify([MC]))}`
    const versions = await getJson(`https://api.modrinth.com/v2/project/${slugOrId}/version?${q}`)
    if (!versions.length) return null
    const order = { release: 0, beta: 1, alpha: 2 }
    versions.sort((a, b) => (order[a.version_type] - order[b.version_type]) || (Date.parse(b.date_published) - Date.parse(a.date_published)))
    return versions[0]
}

async function modModules() {
    const listed = new Set(cfg.mods)
    const queue = [...cfg.mods]
    const seenProjects = new Set()
    const modules = []
    const missing = []
    while (queue.length) {
        const slug = queue.shift()
        const project = await getJson(`https://api.modrinth.com/v2/project/${slug}`)
        if (seenProjects.has(project.id)) continue
        seenProjects.add(project.id)
        const v = await bestVersion(project.id)
        if (!v) {
            // A mod you listed must exist. A dependency without a Fabric build is usually a
            // dependency of the mod's Forge/NeoForge edition, so just note it and move on.
            if (listed.has(slug)) missing.push(project.slug)
            else console.log(`  (skipped dependency ${project.slug}: no Fabric ${MC} build)`)
            continue
        }
        const file = v.files.find(f => f.primary) ?? v.files[0]
        const info = await fileInfo(file.url)
        const safeVer = v.version_number.replace(/[^A-Za-z0-9._+-]/g, '_')
        modules.push({
            id: `com.modrinth.${project.slug.replace(/[^A-Za-z0-9_]/g, '_')}:${project.slug}:${safeVer}@jar`,
            name: project.title,
            type: 'FabricMod',
            required: { value: true },
            artifact: { size: info.size, MD5: info.MD5, url: file.url }
        })
        for (const dep of v.dependencies ?? []) {
            if (dep.dependency_type === 'required' && dep.project_id) queue.push(dep.project_id)
        }
        console.log(`  ${project.title} ${v.version_number}`)
    }
    if (missing.length) {
        throw new Error(`No Fabric ${MC} release on Modrinth for: ${missing.join(', ')}. Remove them from modpack.json or wait for an update.`)
    }
    return modules
}

console.log(`Building distribution for Minecraft ${MC}, Fabric ${LOADER}`)
const fabric = await fabricModule()
console.log('Mods:')
const mods = await modModules()

// ---------- Mods built from this repo ----------
async function localModules() {
    const out = []
    for (const m of cfg.localMods ?? []) {
        const buf = await readFile(join(here, m.file))
        const MD5 = createHash('md5').update(buf).digest('hex')
        // The hash goes in the version so a new build is always re-downloaded.
        out.push({
            id: `${m.id}:${MD5.slice(0, 12)}@jar`,
            name: m.name,
            type: 'FabricMod',
            required: { value: true },
            artifact: { size: buf.length, MD5, url: `${cfg.rawBaseUrl}/modpack/${m.file}` }
        })
        console.log(`  ${m.name} (built from this repo)`)
    }
    return out
}
const local = await localModules()

const s = cfg.server
const distribution = {
    version: cfg.distributionVersion,
    rss: '',
    servers: [{
        id: s.id,
        name: s.name,
        description: s.description,
        icon: s.icon,
        version: cfg.distributionVersion,
        address: s.address,
        minecraftVersion: MC,
        javaOptions: cfg.java,
        mainServer: s.mainServer,
        autoconnect: s.autoconnect,
        modules: [fabric, ...mods, ...local]
    }],
    // Read by the launcher's own-mods check (not part of the Helios spec, ignored by it otherwise).
    blockedMods: cfg.blockedMods
}

await writeFile(join(here, 'distribution.json'), JSON.stringify(distribution, null, 2) + '\n')
console.log(`Wrote distribution.json: ${mods.length} mods (including dependencies).`)
