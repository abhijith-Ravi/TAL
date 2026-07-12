import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';

const execPromise = promisify(exec);

async function packageExtension() {
  console.log('Building extension...');
  try {
    const { stdout, stderr } = await execPromise('npm run build');
    console.log(stdout);
    if (stderr) console.error(stderr);
    
    console.log('Packaging extension to tap-and-learn.zip...');
    // Use PowerShell's Compress-Archive to package the dist directory
    const zipCmd = `powershell -Command "Compress-Archive -Path dist\\* -DestinationPath ..\\tap-and-learn.zip -Force"`;
    const { stdout: zipOut, stderr: zipErr } = await execPromise(zipCmd);
    console.log(zipOut);
    if (zipErr) console.error(zipErr);
    
    console.log('Success! Extension packaged as tap-and-learn.zip in the project root directory.');
  } catch (error) {
    console.error('Failed to package extension:', error);
  }
}

packageExtension();
