// Prints stored booking requests, newest last.  npm run bookings
'use strict';
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'data', 'bookings.jsonl');
if (!fs.existsSync(file)) { console.log('No bookings yet.'); process.exit(0); }
const rows = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
console.table(rows.map((r) => ({
  ref: r.ref, when: `${r.date} ${r.time}`, service: r.service, therapist: r.therapist || '-',
  name: r.contact.fullName, phone: r.contact.phone, via: r.contact.via, urgent: r.flagged ? 'YES' : ''
})));
console.log(rows.length + ' request(s). Full details (including intake answers) are in data/bookings.jsonl');
