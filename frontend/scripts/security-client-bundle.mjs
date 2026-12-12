import fs from 'node:fs';
const walk = directory => fs.existsSync(directory) ? fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry => entry.isDirectory() ? walk(`${directory}/${entry.name}`) : [`${directory}/${entry.name}`]) : [];
const configured = fs.existsSync('.env.local') ? fs.readFileSync('.env.local','utf8') : '';
const entries = Object.fromEntries([...configured.matchAll(/^([A-Z][A-Z0-9_]+)=(.*)$/gm)].map(match => [match[1],match[2].trim().replace(/^['"]|['"]$/g,'')]));
const files=walk('.next/static').filter(file=>/\.(?:js|css|map)$/.test(file));
if(!files.length)throw new Error('Production client bundle missing');
const client=files.map(file=>fs.readFileSync(file,'utf8'));
const secretNames=Object.keys(entries).filter(name=>!name.startsWith('NEXT_PUBLIC_') && /SECRET|TOKEN|PASSWORD|PASS|PRIVATE|SERVICE_ROLE|_KEY$|DATABASE_URL|DIRECT_URL|AUTH_SESSION/.test(name));
const leakedNames=secretNames.filter(name=>{const value=entries[name];return value && value.length>=12 && client.some(chunk=>chunk.includes(value));});
const sourceMaps=files.filter(file=>file.endsWith('.map'));
if(leakedNames.length || sourceMaps.length){console.error(JSON.stringify({leaked_variable_names:leakedNames,public_source_maps:sourceMaps.length}));process.exitCode=1;}
else console.log(`Client bundle checked: ${files.length} assets; no configured server-only values or source maps found.`);
