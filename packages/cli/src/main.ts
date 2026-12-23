import { nodeFetch } from './fetch';
import { run } from './run';

process.exitCode = await run(process.argv.slice(2), { fetch: nodeFetch, out: console.log, err: console.error });
