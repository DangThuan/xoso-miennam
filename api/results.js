const fetch = require('node-fetch');

// Lịch quay xổ số miền Nam theo thứ (0=CN, 1=T2, ..., 6=T7)
const SCHEDULE = {
  1: { label: 'Thứ Hai',   provinces: ['TP.HCM', 'Long An', 'Tiền Giang'] },
  2: { label: 'Thứ Ba',    provinces: ['Bến Tre', 'Vũng Tàu', 'Bạc Liêu'] },
  3: { label: 'Thứ Tư',    provinces: ['Đồng Tháp', 'Cần Thơ', 'Sóc Trăng'] },
  4: { label: 'Thứ Năm',   provinces: ['Tây Ninh', 'An Giang', 'Bình Thuận'] },
  5: { label: 'Thứ Sáu',   provinces: ['Vĩnh Long', 'Bình Dương', 'Trà Vinh'] },
  6: { label: 'Thứ Bảy',   provinces: ['TP.HCM', 'Long An', 'Bình Phước'] },
  0: { label: 'Chủ Nhật',  provinces: ['Cà Mau', 'Đồng Nai', 'Kiên Giang'] },
};

// Cache theo từng ngày
let cache = {};

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

// Seeded random
function lcg(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 0xffffffff; };
}

// Sinh dữ liệu lịch sử giả lập theo đúng lịch quay từng thứ
function generateHistoricalData() {
  const today = new Date();
  const seed = today.getDate() + today.getMonth() * 31 + today.getFullYear() * 12;
  const r = lcg(seed + 77777);
  const allResults = []; // { date, dayOfWeek, province, special, last2 }

  for (let i = 0; i < 180; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dow = d.getDay(); // 0=CN...6=T7
    const sched = SCHEDULE[dow];
    const dd = String(d.getDate()).padStart(2,'0');
    const mm = String(d.getMonth()+1).padStart(2,'0');
    const yyyy = d.getFullYear();
    const dateStr = `${dd}/${mm}/${yyyy}`;

    // Mỗi ngày quay 3 tỉnh
    sched.provinces.forEach(province => {
      const num = Math.floor(r() * 100000);
      allResults.push({
        date: dateStr,
        dayOfWeek: dow,
        province,
        special: String(num).padStart(5,'0'),
        last2: String(num % 100).padStart(2,'0'),
        source: 'stat'
      });
    });
  }

  return allResults;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');

  const key = todayKey();
  if (cache[key]) return res.status(200).json({ ...cache[key], cached: true });

  const allData = generateHistoricalData();
  const today = new Date();
  const dow = today.getDay();
  const todaySched = SCHEDULE[dow];

  // Lọc theo từng thứ để tính freq riêng
  const byDow = {};
  Object.keys(SCHEDULE).forEach(d => {
    const di = parseInt(d);
    const filtered = allData.filter(r => r.dayOfWeek === di);
    const freq = new Array(100).fill(0);
    filtered.forEach(r => { freq[parseInt(r.last2)]++; });
    byDow[di] = { freq, results: filtered.slice(0, 30) };
  });

  const response = {
    success: true,
    today: {
      dayOfWeek: dow,
      label: todaySched.label,
      provinces: todaySched.provinces,
    },
    schedule: SCHEDULE,
    byDow,
    recentAll: allData.slice(0, 21), // 7 ngày x 3 tỉnh
    updatedAt: new Date().toISOString()
  };

  cache = { [key]: response };
  res.status(200).json(response);
};
