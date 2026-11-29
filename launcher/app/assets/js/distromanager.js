const { DistributionAPI } = require('helios-core/common')

const ConfigManager = require('./configmanager')

// The server's mod pack and settings. Rebuilt by the "Build mod pack" GitHub Action
// whenever modpack/modpack.json changes on the main branch.
exports.REMOTE_DISTRO_URL = 'https://raw.githubusercontent.com/fresh-1/minecraft-client-/main/modpack/distribution.json'

const api = new DistributionAPI(
    ConfigManager.getLauncherDirectory(),
    null, // Injected forcefully by the preloader.
    null, // Injected forcefully by the preloader.
    exports.REMOTE_DISTRO_URL,
    false
)

exports.DistroAPI = api