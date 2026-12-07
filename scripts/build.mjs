import {build} from 'esbuild';
import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await copyFile('src/quotation.mjs','public/quotation.mjs');
await build({entryPoints:['src/worker.mjs','src/staging.mjs'],outdir:'dist',outExtension:{'.js':'.mjs'},bundle:true,format:'esm',platform:'browser',target:'es2022',external:['node:buffer'],minify:true});
