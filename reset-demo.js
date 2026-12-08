'use strict';
const fs=require('node:fs'),path=require('node:path');
if(process.argv[2]!=='--confirm'){console.log('Stop the server first. This moves the local demo store into a timestamped backup. Run npm run reset-demo -- --confirm to proceed.');process.exit(0)}
if(process.env.DATA_FILE){console.error('Refusing to reset a custom DATA_FILE.');process.exit(1)}
const file=path.join(__dirname,'data','store.json');if(fs.existsSync(file)){const backup=path.join(__dirname,'data','store.backup-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json');fs.renameSync(file,backup);console.log('Saved backup:',backup)}else console.log('No existing demo store.');console.log('Start the server again to generate a fresh demo.');
