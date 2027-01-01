"""Run the SQL checks in a private, temporary Unix socket cluster only."""
from pathlib import Path
import subprocess as sp
import tempfile
import os

with tempfile.TemporaryDirectory(dir=Path(__file__).resolve().parent) as root:
    env={k:v for k,v in os.environ.items() if not k.startswith('PG')}
    def run(*args):
        sp.run(args,check=True,env=env)
    d=root+'/db'
    run('initdb','-D',d,'-U','postgres','--no-sync','--locale=C','-E','UTF8')
    run('pg_ctl','-D',d,'-l',root+'/db.log','-o',"-h '' -k "+root+' -F','-w','start')
    try:
        run('psql','-X','-h',root,'-U','postgres','-d','postgres','-f',str(Path(__file__).with_suffix('.sql')))
    finally:
        run('pg_ctl','-D',d,'-m','fast','-w','stop')
