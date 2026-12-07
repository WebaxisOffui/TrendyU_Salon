"""Exercise production migrations with independent SQLite connections and concurrent writers."""
import concurrent.futures
import datetime as dt
import pathlib
import sqlite3
import tempfile
import threading

ZONE = dt.timezone(dt.timedelta(hours=5, minutes=30))
day = dt.datetime.now(ZONE).date() + dt.timedelta(days=2)
start = int(dt.datetime.combine(day, dt.time(9), ZONE).timestamp() // 60)

def database(path):
    db = sqlite3.connect(path, timeout=30, isolation_level=None)
    db.execute('PRAGMA foreign_keys=ON')
    return db

def initialize(db):
    db.execute('PRAGMA journal_mode=WAL')
    for migration in sorted(pathlib.Path('db/migrations').glob('*.sql')):
        db.executescript(migration.read_text())

def reserve(db, i, when=start):
    db.execute("INSERT INTO appointments(ref,request_key,service_id,service_name,price,from_price,preferred_min,customer,phone,notes) VALUES(?,?,1,'Eyebrows',300,0,?,'QA',?,'')",
               (str(i), 'key-'+str(i), when, '+9471000'+str(i).zfill(4)))

def approve(db, i, at=start, until=start+60):
    db.execute("UPDATE appointments SET status='confirmed',start_min=?,end_min=? WHERE ref=?", (at,until,str(i)))

def race(n, operation):
    barrier = threading.Barrier(n)
    def run(i):
        with database(path) as db:
            barrier.wait()
            try: operation(db,i); return 'saved'
            except sqlite3.IntegrityError as err: return str(err)
    with concurrent.futures.ThreadPoolExecutor(n) as executor:
        return list(executor.map(run, range(n)))

with tempfile.TemporaryDirectory() as tmp:
    for n in (1,5,10,20,30):
        path = str(pathlib.Path(tmp) / (str(n)+'.db'))
        with database(path) as db:
            initialize(db)
            assert race(n,reserve).count('saved') == n
            outcomes=race(n,approve)
            assert outcomes.count('saved')==min(3,n) and outcomes.count('capacity')==max(0,n-3),outcomes
            assert db.execute("SELECT count(*) FROM appointments WHERE status='confirmed'").fetchone()[0]==min(n,3)
            assert db.execute('SELECT count(*) FROM appointment_history').fetchone()[0]==n+min(3,n)
            print(f'{n} competing requests persisted; {min(3,n)} approvals; {max(0,n-3)} capacity conflicts')
    path=str(pathlib.Path(tmp)/'edges.db')
    with database(path) as db:
        initialize(db)
        for i in range(7):reserve(db,i)
        db.execute('UPDATE business SET capacity=2')
        approve(db,0,start,start+30);approve(db,1,start+30,start+60)
        approve(db,2,start,start+60)  # overlaps two other appointments at different instants
        for sql in ["UPDATE business SET capacity=1",f"INSERT INTO blocked_periods(start_min,end_min) VALUES({start+10},{start+12})",f"UPDATE appointments SET status='confirmed',start_min={start+29},end_min={start+31} WHERE ref='3'"]:
            try:db.execute(sql);raise AssertionError(sql)
            except sqlite3.IntegrityError:pass
        approve(db,3,start+60,start+90)
        db.execute("UPDATE appointments SET status='cancelled' WHERE ref='2'")
        approve(db,4,start,start+60)
        with sqlite3.connect(':memory:') as restored:
            db.backup(restored)
            assert restored.execute('PRAGMA integrity_check').fetchone()==('ok',)
            assert restored.execute('SELECT count(*) FROM appointments').fetchone()==(7,)
        print('Boundary, peak occupancy, capacity reduction, block conflict, cancellation and backup restore passed')
