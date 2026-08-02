/**
 * regenerate-csvs.mjs
 *
 * Reads each CSV from public/, randomises the uniform columns described in the
 * spec, and writes the result back to the same file.
 *
 * No external dependencies – only built-in Node.js APIs.
 *
 * Deterministic variety: uses a simple LCG seeded by row index so every run
 * produces the same output (good for diffing), but each row gets a different
 * value.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.resolve(__dirname, '..', 'public');

// ---------------------------------------------------------------------------
// Tiny deterministic RNG (LCG) – seeded per-row so output is reproducible
// ---------------------------------------------------------------------------
function makeLCG(seed) {
  let s = seed >>> 0;
  return {
    next() {
      // Park-Miller style: multiplier 1664525, increment 1013904223, mod 2^32
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 0x100000000; // float in [0, 1)
    },
    pick(arr) {
      return arr[Math.floor(this.next() * arr.length)];
    },
    weighted(items, weights) {
      const total = weights.reduce((a, b) => a + b, 0);
      let r = this.next() * total;
      for (let i = 0; i < items.length; i++) {
        r -= weights[i];
        if (r <= 0) return items[i];
      }
      return items[items.length - 1];
    },
    bool(probability) {
      return this.next() < probability;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}

// ---------------------------------------------------------------------------
// CSV parser – handles the flights.csv quirk where data has one more column
// than the header. Returns { headers: string[], rows: string[][] }.
// We keep all parsing simple (no quoted-field handling needed for these CSVs).
// ---------------------------------------------------------------------------
function parseCSV(text) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const headers = lines[0].split(',');
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '') continue;
    rows.push(line.split(','));
  }
  return { headers, rows };
}

function serializeCSV(headers, rows) {
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n') + '\n';
}

function readCSV(filename) {
  const fp = path.join(PUBLIC, filename);
  return parseCSV(fs.readFileSync(fp, 'utf8'));
}

function writeCSV(filename, headers, rows) {
  const fp = path.join(PUBLIC, filename);
  fs.writeFileSync(fp, serializeCSV(headers, rows), 'utf8');
}

// ---------------------------------------------------------------------------
// Helper: find column index in headers (throws if not found)
// ---------------------------------------------------------------------------
function col(headers, name) {
  const i = headers.indexOf(name);
  if (i === -1) throw new Error(`Column "${name}" not found`);
  return i;
}

// ---------------------------------------------------------------------------
// flights.csv
//
// The data rows have 32 columns but the header only has 31 – there is an
// extra airline-code column at position 2 in every data row.  All target
// columns are therefore at (header index + 1) for indices >= 2.
// ---------------------------------------------------------------------------
function processFlights() {
  const { headers, rows } = readCSV('flights.csv');

  // Actual data column offsets (header + 1 because of the extra col at pos 2)
  const IDX = {
    delay_minutes: col(headers, 'delay_minutes') + 1,  // 12
    status:        col(headers, 'status') + 1,          // 13
    gate:          col(headers, 'gate') + 1,            // 14
    terminal:      col(headers, 'terminal') + 1,        // 16
  };

  const gates = [
    ...Array.from({ length: 20 }, (_, i) => `A${i + 1}`),
    ...Array.from({ length: 50 }, (_, i) => `B${i + 1}`),
    ...Array.from({ length: 15 }, (_, i) => `C${i + 1}`),
  ];

  const statusItems    = ['Scheduled','Boarding','Gate Closing','Departed','Landed','Cancelled','Delayed','Taxiing'];
  const statusWeights  = [20,          15,         8,            30,        15,      5,           5,        2];
  const delayByStatus  = {
    Scheduled:     0,
    Boarding:      0,
    'Gate Closing':0,
    Departed:      0,
    Landed:        0,
    Cancelled:     0,
    Delayed:       null, // pick one of the delay buckets
    Taxiing:       0,
  };
  const delayBuckets = [15, 30, 45, 60, 90, 120];

  for (let i = 0; i < rows.length; i++) {
    const rng = makeLCG(i * 7 + 1);
    const row = rows[i];

    // terminal – T3 50%, T2 30%, T1 20%
    row[IDX.terminal] = rng.weighted(['T3','T2','T1'], [50, 30, 20]);

    // status
    const status = rng.weighted(statusItems, statusWeights);
    row[IDX.status] = status;

    // delay_minutes – consistent with status
    if (status === 'Delayed') {
      row[IDX.delay_minutes] = String(rng.pick(delayBuckets));
    } else {
      row[IDX.delay_minutes] = '0';
    }

    // gate
    row[IDX.gate] = rng.pick(gates);
  }

  writeCSV('flights.csv', headers, rows);
  console.log(`✓ flights.csv         – ${rows.length} rows updated`);
}

// ---------------------------------------------------------------------------
// maintenance_logs.csv
// ---------------------------------------------------------------------------
function processMaintenance() {
  const { headers, rows } = readCSV('maintenance_logs.csv');

  // Resolve column indices BEFORE any splice; we handle "status" separately below
  const IDX = {
    issue_type:          col(headers, 'issue_type'),
    priority:            col(headers, 'priority'),
    defect_description:  col(headers, 'defect_description'),
    component_replaced:  col(headers, 'component_replaced'),
    crs_required:        col(headers, 'crs_required'),
    part_ordered:        col(headers, 'part_ordered'),
  };

  const issueTypes = [
    'Engine Check','Hydraulic Service','Avionics Inspection','Landing Gear Check',
    'Fuel System Check','Cabin Pressurization','APU Maintenance','Brake Inspection',
    'Tire Replacement','Navigation System Check','Electrical System','Air Conditioning',
    'Oxygen System','Fire Suppression Check','Fuselage Inspection',
  ];
  const defects = [
    'Hydraulic leak detected','Engine vibration above threshold','Avionics display malfunction',
    'Landing gear not retracting','Fuel pressure drop','Pressurization valve faulty',
    'APU start failure','Brake wear indicator triggered','Tire pressure low','GPS signal loss',
    'Short circuit in panel','AC unit not cooling','Oxygen flow restricted',
    'Suppression system fault','Micro-fracture detected',
  ];
  const components = [
    'Seal','Actuator','Display Unit','Hydraulic Pump','Fuel Valve','Pressure Valve',
    'Starter Motor','Brake Pad','Tire','GPS Module','Circuit Breaker','Compressor',
    'Oxygen Regulator','Suppression Valve','None',
  ];

  // Check if there's a "status" column; if missing we'll patch it into the header
  let statusColIdx = headers.indexOf('status');
  if (statusColIdx === -1) {
    // insert after priority
    statusColIdx = IDX.priority + 1;
    headers.splice(statusColIdx, 0, 'status');
    for (const row of rows) row.splice(statusColIdx, 0, 'Open');
    // Re-resolve indices after splice
    for (const key of Object.keys(IDX)) {
      if (IDX[key] >= statusColIdx && key !== 'status') IDX[key]++;
    }
  }

  for (let i = 0; i < rows.length; i++) {
    const rng = makeLCG(i * 13 + 3);
    const row = rows[i];

    // Use index into paired arrays to keep issue_type / defect / component aligned
    const pairIdx = rng.int(0, issueTypes.length - 1);
    row[IDX.issue_type]         = issueTypes[pairIdx];
    row[IDX.defect_description] = defects[pairIdx];
    row[IDX.component_replaced] = components[pairIdx];

    row[IDX.priority]  = rng.weighted(
      ['Critical','High','Medium','Low'],
      [10, 25, 40, 25]
    );
    row[statusColIdx]  = rng.weighted(
      ['Open','In Progress','Resolved','Deferred'],
      [30, 25, 40, 5]
    );
    row[IDX.crs_required]  = rng.bool(0.30) ? 'True' : 'False';
    row[IDX.part_ordered]  = rng.bool(0.35) ? 'True' : 'False';
  }

  writeCSV('maintenance_logs.csv', headers, rows);
  console.log(`✓ maintenance_logs.csv – ${rows.length} rows updated`);
}

// ---------------------------------------------------------------------------
// baggage.csv
// ---------------------------------------------------------------------------
function processBaggage() {
  const { headers, rows } = readCSV('baggage.csv');

  const IDX = {
    status:           col(headers, 'status'),
    dimensions:       col(headers, 'dimensions'),
    check_in_location:col(headers, 'check_in_location'),
    carousel:         col(headers, 'carousel'),
    handling_area:    col(headers, 'handling_area'),
    priority_handling:col(headers, 'priority_handling'),
    fragile_flag:     col(headers, 'fragile_flag'),
    tag_scanned:      col(headers, 'tag_scanned'),
  };

  const carousels = Array.from({ length: 15 }, (_, i) => `C${i + 1}`);

  for (let i = 0; i < rows.length; i++) {
    const rng = makeLCG(i * 11 + 5);
    const row = rows[i];

    row[IDX.status] = rng.weighted(
      ['Loaded','In Transit','Delivered','Delayed','Lost','Screening','Offloaded'],
      [40, 20, 20, 8, 2, 5, 5]
    );
    row[IDX.dimensions] = rng.pick([
      '55x40x23','70x50x30','80x60x40','45x35x20','100x70x50','60x45x25'
    ]);
    row[IDX.check_in_location] = rng.pick([
      'Check-in Counter A','Check-in Counter B','Self Check-in','Online Check-in',
      'Kiosk 3','Kiosk 7','Counter C12','Business Lounge'
    ]);
    row[IDX.carousel]         = rng.pick(carousels);
    row[IDX.handling_area]    = rng.pick([
      'Ramp','Baggage Hall','Transfer Area','Oversized','Priority Handling','Cold Storage'
    ]);
    row[IDX.priority_handling] = rng.bool(0.15) ? 'True' : 'False';
    row[IDX.fragile_flag]      = rng.bool(0.10) ? '1' : '0';
    row[IDX.tag_scanned]       = rng.bool(0.80) ? 'True' : 'False';
  }

  writeCSV('baggage.csv', headers, rows);
  console.log(`✓ baggage.csv         – ${rows.length} rows updated`);
}

// ---------------------------------------------------------------------------
// staff_shifts.csv
// ---------------------------------------------------------------------------
function processStaff() {
  const { headers, rows } = readCSV('staff_shifts.csv');

  const IDX = {
    role:          col(headers, 'role'),
    position:      col(headers, 'position'),
    terminal:      col(headers, 'terminal'),
    area:          col(headers, 'area'),
    hours_worked:  col(headers, 'hours_worked'),
    overtime_flag: col(headers, 'overtime_flag'),
    language:      col(headers, 'language'),
  };

  for (let i = 0; i < rows.length; i++) {
    const rng = makeLCG(i * 17 + 7);
    const row = rows[i];

    row[IDX.role]     = rng.pick([
      'Security','Ground Handling','Operations','Retail','Maintenance',
      'Check-in','Gate Agent','Customs'
    ]);
    row[IDX.position] = rng.pick([
      'Agent','Supervisor','Manager','Lead','Specialist','Coordinator'
    ]);
    row[IDX.terminal] = rng.weighted(['T1','T2','T3'], [20, 30, 50]);
    row[IDX.area]     = rng.pick([
      'Gate A','Gate B','Gate C','Security Checkpoint','Baggage Claim',
      'Check-in Hall','Retail Zone','Apron','Control Tower','Immigration'
    ]);
    row[IDX.hours_worked]  = String(rng.pick([6, 8, 10, 12]));
    row[IDX.overtime_flag] = rng.bool(0.20) ? 'True' : 'False';
    row[IDX.language]      = rng.pick([
      'English','Hindi','Tamil','Telugu','Bengali','Marathi','Gujarati'
    ]);
  }

  writeCSV('staff_shifts.csv', headers, rows);
  console.log(`✓ staff_shifts.csv    – ${rows.length} rows updated`);
}

// ---------------------------------------------------------------------------
// security_screening.csv
// ---------------------------------------------------------------------------
function processSecurity() {
  const { headers, rows } = readCSV('security_screening.csv');

  const IDX = {
    checkpoint:     col(headers, 'checkpoint'),
    result:         col(headers, 'result'),
    equipment_used: col(headers, 'equipment_used'),
    queue_depth:    col(headers, 'queue_depth'),
    alarm_triggered:col(headers, 'alarm_triggered'),
    manual_search:  col(headers, 'manual_search'),
    wait_minutes:   col(headers, 'wait_minutes'),
    shift_id:       col(headers, 'shift_id'),
  };

  for (let i = 0; i < rows.length; i++) {
    const rng = makeLCG(i * 19 + 9);
    const row = rows[i];

    row[IDX.checkpoint] = rng.pick([
      'Alpha Gate','Beta Gate','Terminal 1 North','Terminal 1 South',
      'Terminal 2 Main','Terminal 3 East','Terminal 3 West',
      'VIP Lane','Business Lane','Transfer Hub'
    ]);
    row[IDX.result] = rng.weighted(
      ['Clear','Flagged','Secondary'],
      [85, 8, 7]
    );
    row[IDX.equipment_used] = rng.pick([
      'XRAY-1','XRAY-2','XRAY-3','BODY-SCAN-1','BODY-SCAN-2','ETD-1','ETD-2'
    ]);
    row[IDX.queue_depth]     = String(rng.int(5, 80));
    row[IDX.alarm_triggered] = rng.bool(0.10) ? 'True' : 'False';
    row[IDX.manual_search]   = rng.bool(0.08) ? 'True' : 'False';
    row[IDX.wait_minutes]    = String(rng.int(1, 25));
    row[IDX.shift_id]        = rng.pick(['SHIFT-1','SHIFT-2','SHIFT-3']);
  }

  writeCSV('security_screening.csv', headers, rows);
  console.log(`✓ security_screening.csv – ${rows.length} rows updated`);
}

// ---------------------------------------------------------------------------
// gate_events.csv
// ---------------------------------------------------------------------------
function processGateEvents() {
  const { headers, rows } = readCSV('gate_events.csv');

  const IDX = {
    gate:           col(headers, 'gate'),
    terminal:       col(headers, 'terminal'),
    event_type:     col(headers, 'event_type'),
    event_category: col(headers, 'event_category'),
    is_delayed:     col(headers, 'is_delayed'),
    duration_minutes:col(headers, 'duration_minutes'),
  };

  const gates = [
    ...Array.from({ length: 20 }, (_, i) => `A${i + 1}`),
    ...Array.from({ length: 50 }, (_, i) => `B${i + 1}`),
    ...Array.from({ length: 15 }, (_, i) => `C${i + 1}`),
  ];

  for (let i = 0; i < rows.length; i++) {
    const rng = makeLCG(i * 23 + 11);
    const row = rows[i];

    row[IDX.gate]     = rng.pick(gates);
    row[IDX.terminal] = rng.weighted(['T1','T2','T3'], [20, 30, 50]);
    row[IDX.event_type] = rng.pick([
      'Boarding Start','Boarding Complete','Gate Open','Gate Closed',
      'Aircraft Arrived','Aircraft Departed','Delay Announced',
      'Flight Cancelled','Security Alert','Medical Emergency'
    ]);
    row[IDX.event_category] = rng.pick([
      'Routine','Delay','Emergency','Maintenance','Security'
    ]);
    row[IDX.is_delayed]       = rng.bool(0.20) ? 'True' : 'False';
    row[IDX.duration_minutes] = String(rng.int(30, 180));
  }

  writeCSV('gate_events.csv', headers, rows);
  console.log(`✓ gate_events.csv     – ${rows.length} rows updated`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
console.log('Regenerating CSV data files…\n');

processFlights();
processMaintenance();
processBaggage();
processStaff();
processSecurity();
processGateEvents();

console.log('\nDone. All 6 files updated in public/');
