const fs = require('fs');
const files = fs.readdirSync('certificates').filter(f => /\.(jpg|jpeg|png)$/i.test(f)).sort();
const out = 'const CERTIFICATES = [\n' + files.map((f, i) => `  {
    title: 'Certification ${i + 1}',
    org: 'Recognized Institution',
    date: '2025',
    img: 'certificates/${f}',
    desc: 'Awarded for outstanding performance, participation, and dedication to excellence.'
  }`).join(',\n') + '\n];';
fs.writeFileSync('certs.js', out);
