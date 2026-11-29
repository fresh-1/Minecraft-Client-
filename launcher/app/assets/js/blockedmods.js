/**
 * Checks the player's own mods (the "drop-in" mods folder of the server instance)
 * against the blocked list published in distribution.json (`blockedMods`).
 *
 * This is a deterrent, not real anti-cheat: anyone can edit a mod's ID. Real
 * protection has to come from a server-side anti-cheat plugin.
 */
const fs     = require('fs-extra')
const path   = require('path')
const AdmZip = require('adm-zip')

const MOD_FILE = /\.(jar|zip)$/i

function readModIds(file) {
    const ids = []
    try {
        const zip = new AdmZip(file)
        const entry = zip.getEntry('fabric.mod.json')
        if(entry) {
            // Some mods put comments/control chars in fabric.mod.json; be lenient.
            const text = entry.getData().toString('utf8').replace(/[\u0000-\u001f]+/g, ' ')
            const json = JSON.parse(text)
            if(json.id) ids.push(String(json.id).toLowerCase())
            for(const p of [].concat(json.provides || [])) ids.push(String(p).toLowerCase())
        }
    } catch(_err) {
        // Unreadable jar: fall back to the file name check below.
    }
    return ids
}

function normalise(s) {
    return s.toLowerCase().replace(/[^a-z0-9]/g, '')
}

/**
 * @param {string} gameDir The server instance folder (contains /mods).
 * @param {string[]} blocked Blocked Fabric mod IDs.
 * @returns {{file: string, id: string}[]} Enabled mods that are blocked.
 */
exports.findBlockedMods = function(gameDir, blocked) {
    if(!Array.isArray(blocked) || blocked.length === 0) return []
    const blockedIds = new Set(blocked.map(b => String(b).toLowerCase()))
    const blockedNorm = blocked.map(normalise).filter(b => b.length >= 4)
    const modsDir = path.join(gameDir, 'mods')
    if(!fs.existsSync(modsDir)) return []

    const hits = []
    const walk = (dir, depth) => {
        for(const name of fs.readdirSync(dir)) {
            const full = path.join(dir, name)
            const stat = fs.statSync(full)
            if(stat.isDirectory()) {
                if(depth < 1) walk(full, depth + 1) // version-specific sub folder
                continue
            }
            if(!MOD_FILE.test(name)) continue // .disabled files are ignored by Fabric
            const ids = readModIds(full)
            const idHit = ids.find(id => blockedIds.has(id))
            const nameNorm = normalise(name)
            const nameHit = blockedNorm.find(b => nameNorm.startsWith(b))
            if(idHit || nameHit) {
                hits.push({ file: path.relative(modsDir, full), id: idHit || nameHit })
            }
        }
    }
    walk(modsDir, 0)
    return hits
}
