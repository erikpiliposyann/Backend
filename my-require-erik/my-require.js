// my-require.js
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Level 2: key = absolute filename, value = module object
const myCache = {};

function resolveFilename(request, fromDir) {
    const base = path.resolve(fromDir, request);
    if (fs.existsSync(base) && fs.statSync(base).isFile()) {
        return base;
    }
    if (fs.existsSync(base + '.js') && fs.statSync(base + '.js').isFile()) {
        return base + '.js';
    }
    if (fs.existsSync(base + '.json') && fs.statSync(base + '.json').isFile()) {
        return base + '.json';
    }
    if (fs.existsSync(base) && fs.statSync(base).isDirectory()) {
        const pkgPath = path.join(base, 'package.json');
    
        if (fs.existsSync(pkgPath)) {
            const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
            if (pkg.main) {
                return path.resolve(base, pkg.main);
            }
        }
    
        const indexPath = path.join(base, 'index.js');
        if (fs.existsSync(indexPath)) {
            return indexPath;
        }
    }

    const err = new Error(`Cannot find module '${request}'`);
    err.code = 'MODULE_NOT_FOUND';
    throw err;
}

function loadModule(filename) {
    const module = { exports: {}, filename, loaded: false };
    myCache[filename] = module;

    const data = fs.readFileSync(filename, 'utf8'); 

    if (filename.endsWith('.json')) {
        module.exports = JSON.parse(data);
        module.loaded = true;  
        return module.exports;             
    }

    const fn = vm.compileFunction(
        data,
        ['exports', 'require', 'module', '__filename', '__dirname'],
        { filename }
    );

    const localRequire = (request) => {
        return myRequire(request, path.dirname(filename));
    };

    fn.call(
        module.exports,                 
        module.exports,                 
        localRequire,                   
        module,                        
        filename,                        
        path.dirname(filename)      
    );
    
    module.loaded = true;
    return module.exports;
}

function myRequire(request, fromDir = process.cwd()) {
    const filename = resolveFilename(request, fromDir);
    if(myCache[filename]) {
        return myCache[filename].exports;
    }

    
    return loadModule(filename);
}

myRequire.cache = myCache;
module.exports = myRequire;