import { pathToFileURL } from 'node:url';
export function standalone(url, command) {
  if (process.argv[1] && pathToFileURL(process.argv[1]).href === url) {
    import('../cli.js').then(({ main }) => main([command, ...process.argv.slice(2)])).then(code => { process.exitCode = code; }).catch(() => { process.stderr.write('CLI initialization failed\n'); process.exitCode = 1; });
  }
}
