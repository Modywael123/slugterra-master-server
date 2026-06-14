// ================================================
// Slugterra Dark Waters - Master List Server v2.0
// Handles community servers + LAN room codes
// ================================================

const express = require('express');
const app = express();
app.use(express.json());
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', '*');
    next();
});

const PORT = process.env.PORT || 3000;

let servers = [];
let roomCodes = {};

const SERVER_TIMEOUT = 60000; // 60 seconds

function cleanDeadServers() {
    const now = Date.now();
    servers = servers.filter(s => now - s.lastHeartbeat < SERVER_TIMEOUT);
    // Clean expired room codes (24 hours)
    for (let code in roomCodes) {
        if (now - roomCodes[code].createdAt > 86400000) {
            delete roomCodes[code];
        }
    }
}

function generateCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

// ------------------------------------------------
// GET /
// Welcome message
// ------------------------------------------------
app.get('/', (req, res) => {
    res.json({
        name: 'Slugterra Dark Waters Revival Server',
        version: '2.0',
        status: 'online',
        endpoints: {
            servers: 'GET /servers',
            register: 'POST /servers/register',
            heartbeat: 'POST /servers/heartbeat',
            remove: 'DELETE /servers/:id',
            createCode: 'POST /codes/create',
            lookupCode: 'GET /codes/:code',
            health: 'GET /health'
        }
    });
});

// ------------------------------------------------
// GET /servers
// Returns list of all active community servers
// ------------------------------------------------
app.get('/servers', (req, res) => {
    cleanDeadServers();
    res.json({
        success: true,
        count: servers.length,
        servers: servers.map(s => ({
            id: s.id,
            name: s.name,
            address: s.address,
            port: s.port,
            region: s.region,
            players: s.players,
            maxPlayers: s.maxPlayers,
            version: s.version,
            ping: s.ping || 0
        }))
    });
});

// ------------------------------------------------
// POST /servers/register
// Host registers their community server
// Body: { name, address, port, region, maxPlayers, version }
// ------------------------------------------------
app.post('/servers/register', (req, res) => {
    const { name, address, port, region, maxPlayers, version } = req.body;

    if (!name || !address || !port) {
        return res.status(400).json({
            success: false,
            message: 'name, address and port are required'
        });
    }

    // Check if server already registered
    const existing = servers.find(s => s.address === address && s.port === port);
    if (existing) {
        existing.lastHeartbeat = Date.now();
        existing.players = req.body.players || existing.players;
        return res.json({
            success: true,
            id: existing.id,
            message: 'Server updated'
        });
    }

    const newServer = {
        id: Date.now().toString(),
        name,
        address,
        port: parseInt(port),
        region: region || 'Global',
        players: 0,
        maxPlayers: maxPlayers || 20,
        version: version || '2.0.8',
        ping: 0,
        lastHeartbeat: Date.now()
    };

    servers.push(newServer);
    console.log(`New server registered: ${name} at ${address}:${port}`);

    res.json({
        success: true,
        id: newServer.id,
        message: 'Server registered!'
    });
});

// ------------------------------------------------
// POST /servers/heartbeat
// Server sends this every 30 seconds to stay alive
// Body: { id, players }
// ------------------------------------------------
app.post('/servers/heartbeat', (req, res) => {
    const { id, players } = req.body;
    const server = servers.find(s => s.id === id);

    if (!server) {
        return res.status(404).json({
            success: false,
            message: 'Server not found. Re-register.'
        });
    }

    server.lastHeartbeat = Date.now();
    server.players = players !== undefined ? players : server.players;

    res.json({ success: true });
});

// ------------------------------------------------
// DELETE /servers/:id
// Server going offline gracefully
// ------------------------------------------------
app.delete('/servers/:id', (req, res) => {
    const { id } = req.params;
    servers = servers.filter(s => s.id !== id);
    console.log(`Server ${id} went offline`);
    res.json({ success: true, message: 'Server removed' });
});

// ------------------------------------------------
// POST /codes/create
// Host creates a room code for LAN/private server
// Body: { address, port, name }
// Returns: { code: "123456" }
// ------------------------------------------------
app.post('/codes/create', (req, res) => {
    const { address, port, name } = req.body;

    if (!address || !port) {
        return res.status(400).json({
            success: false,
            message: 'address and port are required'
        });
    }

    // Generate unique code
    let code = generateCode();
    while (roomCodes[code]) {
        code = generateCode();
    }

    roomCodes[code] = {
        address,
        port: parseInt(port),
        name: name || 'Private Server',
        createdAt: Date.now()
    };

    console.log(`Room code created: ${code} for ${address}:${port}`);

    res.json({
        success: true,
        code,
        message: 'Share this code with your friend!'
    });
});

// ------------------------------------------------
// GET /codes/:code
// Player looks up a server by room code
// ------------------------------------------------
app.get('/codes/:code', (req, res) => {
    cleanDeadServers();
    const { code } = req.params;
    const server = roomCodes[code];

    if (!server) {
        return res.status(404).json({
            success: false,
            message: 'Code not found or expired'
        });
    }

    res.json({
        success: true,
        address: server.address,
        port: server.port,
        name: server.name
    });
});

// ------------------------------------------------
// GET /health
// Simple health check
// ------------------------------------------------
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        serverCount: servers.length,
        activeCodes: Object.keys(roomCodes).length,
        uptime: process.uptime()
    });
});

app.listen(PORT, () => {
    console.log(`\n🎮 Slugterra Dark Waters Revival Server v2.0`);
    console.log(`🚀 Running on port ${PORT}`);
    console.log(`\nEndpoints:`);
    console.log(`  GET    /              - Server info`);
    console.log(`  GET    /servers       - List community servers`);
    console.log(`  POST   /servers/register - Register server`);
    console.log(`  POST   /servers/heartbeat - Keep alive`);
    console.log(`  DELETE /servers/:id   - Remove server`);
    console.log(`  POST   /codes/create  - Create room code`);
    console.log(`  GET    /codes/:code   - Look up room code`);
    console.log(`  GET    /health        - Health check\n`);
});
