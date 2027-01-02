# dnsbatch-cli

Batch DNS resolver for A and CNAME records. Reads one domain per line, resolves with bounded concurrency, and writes CSV to stdout or an output file.

```sh
node --experimental-strip-types src/cli.ts domains.txt --types A,CNAME --concurrency 8
```

Output columns are domain,type,status,value,error.

`--timeout` is milliseconds per lookup; `--out` writes the CSV to a file. The process exits 1 when any lookup fails and 2 on usage errors.
