/**
 * Engineering dataset for LG Display 6870C-0532B T-Con Board
 * (V15 FHD DRD_non-scaning_v0.2 | LG 49LK6100PVA)
 * World Coordinate System: 1 unit = 10 mm (Board: 14.8 x 6.4 units)
 * X: -7.4 (Left) to +7.4 (Right)
 * Z: -3.2 (Top edge: CN4 & CN3) to +3.2 (Bottom edge: CN1 & OP1)
 */

export const BOARD_SPEC = {
  width: 14.8,
  height: 6.4,
  thickness: 0.16,
  stepX: -3.35,   // Step cutout x-coordinate on bottom-left
  stepZ: 0.18     // Step cutout z-coordinate (left wing ends here)
};

export const SIGNALS = [
  {
    id: 'VGH_ODD',
    name: 'VGH_ODD',
    faName: 'سیگنال گیت فرد (VGH_ODD)',
    color: '#ff9800',
    hex: 0xff9800,
    normalVoltage: '+28V ↔ -5V (متناوب)',
    bypassDesc: 'پس از ایزوله‌سازی از U11 (برداشتن R104 یا برش قبل از CN4) به ولتاژ ثابت VGH (+28V) یا VGL (-5V) متصل می‌شود.',
    desc: 'خروجی لول‌شیفتر U11 برای درایو ردیف‌های فرد مدار GIP پنل. خرابی یا نشتی این خط در پنل باعث فریز شدن تصویر یا دوپله شدن می‌شود.',
    isBypassTarget: true
  },
  {
    id: 'VGH_EVEN',
    name: 'VGH_EVEN',
    faName: 'سیگنال گیت زوج (VGH_EVEN)',
    color: '#f43f5e',
    hex: 0xf43f5e,
    normalVoltage: '-5V ↔ +28V (متناوب)',
    bypassDesc: 'مکمل فازی VGH_ODD است. در روش استاندارد بایپس، اگر VGH_ODD به +28V وصل شد، VGH_EVEN به -5V (یا برعکس) متصل می‌شود.',
    desc: 'خروجی لول‌شیفتر U11 (از طریق R111) برای درایو ردیف‌های زوج GIP پنل. در حالت عادی معکوس VGH_ODD سوئیچ می‌شود.',
    isBypassTarget: true
  },
  {
    id: 'VGH',
    name: 'VGH (+28V)',
    faName: 'ریل تغذیه مثبت گیت (VGH)',
    color: '#ef4444',
    hex: 0xef4444,
    normalVoltage: '+27.5V ~ +28.5V DC',
    bypassDesc: 'منبع اصلی ولتاژ مثبت ثابت (+28V) برای سیم‌کشی جامپر بایپس. تست‌پد VGH بالای آی‌سی U11 (کنار R513 و R107) قرار دارد.',
    desc: 'ولتاژ مثبت روشن‌کردن ترانزیستورهای TFT پنل که توسط مدار Charge Pump آی‌سی SW5084B تولید و از طریق R513 (0Ω) توزیع می‌شود.',
    isBypassTarget: true
  },
  {
    id: 'VGL',
    name: 'VGL (-5V)',
    faName: 'ریل تغذیه منفی گیت (VGL)',
    color: '#38bdf8',
    hex: 0x38bdf8,
    normalVoltage: '-5.0V ~ -6.0V DC',
    bypassDesc: 'منبع اصلی ولتاژ منفی ثابت (-5V) برای سیم‌کشی جامپر بایپس. تست‌پد VGL سمت چپ بالای U11 (کنار R108) و همچنین زیر CN4 موجود است.',
    desc: 'ولتاژ منفی خاموش‌کردن ترانزیستورهای TFT پنل که از طریق R108 (0Ω) به مدار GIP سمت چپ (CN4) و راست (CN3) می‌رسد.',
    isBypassTarget: true
  },
  {
    id: 'CLK',
    name: 'CLK1 – CLK6',
    faName: 'خطوط کلاک گیت (CLK1 تا CLK6)',
    color: '#22c55e',
    hex: 0x22c55e,
    normalVoltage: 'پالس -5V تا +28V',
    bypassDesc: 'در بایپس صرفاً VGH_ODD/EVEN معمولاً به خطوط کلاک دست زده نمی‌شود؛ مگر اینکه اتصالی کوتاه داخل GIP روی یکی از کلاک‌ها باشد.',
    desc: '۶ خط کلاک زمان‌بندی اسکن عمودی پنل که از U11 (از طریق آرایه مقاومت‌های R120–R128) به پین‌های سمت راست CN4 و CN3 می‌روند.',
    isBypassTarget: false
  },
  {
    id: 'VST_VCOM',
    name: 'VST / VCOM',
    faName: 'پالس شروع (VST) و ولتاژ مرجع (VCOM)',
    color: '#a855f7',
    hex: 0xa855f7,
    normalVoltage: 'VST: پالس | VCOM: ~6.8V',
    bypassDesc: 'این خطوط در حالت بایپس دست‌نخورده باقی می‌مانند تا شروع فریم (VST) و کنتراست مرجع (VCOM) سالم بماند.',
    desc: 'VST پالس شروع هر فریم تصویر است و VCOM_top / VCOM_bottom ولتاژ مرجع الکترود مشترک پنل IPS ال‌جی را تأمین می‌کنند.',
    isBypassTarget: false
  }
];

/**
 * 12 Staggered Test Pads directly under CN4 right side (Pins 1-12)
 * Verified from macro photo 1000263962.jpg
 */
export const CN4_TEST_PADS = [
  { id: 'TP_VCOM_TOP', name: 'VCOM_top', signal: 'VST_VCOM', pin: 1, x: -3.26, z: -2.02, row: 'top', volt: '~6.8V DC' },
  { id: 'TP_VST',      name: 'VST',      signal: 'VST_VCOM', pin: 2, x: -3.33, z: -1.80, row: 'bot', volt: 'پالس شروع فریم' },
  { id: 'TP_VCOM_BOT', name: 'VCOM_bot', signal: 'VST_VCOM', pin: 3, x: -3.41, z: -2.02, row: 'top', volt: '~6.8V DC' },
  { id: 'TP_VGH_EVEN', name: 'VGH_EVEN', signal: 'VGH_EVEN', pin: 4, x: -3.49, z: -1.80, row: 'bot', volt: '-5V ↔ +28V' },
  { id: 'TP_VGL_CN4',  name: 'VGL',      signal: 'VGL',      pin: 5, x: -3.57, z: -2.02, row: 'top', volt: '-5.0V DC' },
  { id: 'TP_CLK6',     name: 'CLK6',     signal: 'CLK',      pin: 6, x: -3.65, z: -1.80, row: 'bot', volt: 'کلاک GIP 6' },
  { id: 'TP_VGH_ODD',  name: 'VGH_ODD',  signal: 'VGH_ODD',  pin: 7, x: -3.73, z: -2.02, row: 'top', volt: '+28V ↔ -5V' },
  { id: 'TP_CLK4',     name: 'CLK4',     signal: 'CLK',      pin: 8, x: -3.81, z: -1.80, row: 'bot', volt: 'کلاک GIP 4' },
  { id: 'TP_CLK5',     name: 'CLK5',     signal: 'CLK',      pin: 9, x: -3.89, z: -2.02, row: 'top', volt: 'کلاک GIP 5' },
  { id: 'TP_CLK2',     name: 'CLK2',     signal: 'CLK',      pin: 10, x: -3.97, z: -1.80, row: 'bot', volt: 'کلاک GIP 2' },
  { id: 'TP_CLK3',     name: 'CLK3',     signal: 'CLK',      pin: 11, x: -4.05, z: -2.02, row: 'top', volt: 'کلاک GIP 3' },
  { id: 'TP_CLK1',     name: 'CLK1',     signal: 'CLK',      pin: 12, x: -4.13, z: -1.80, row: 'bot', volt: 'کلاک GIP 1' }
];

/**
 * Key Power & Control Test Pads around U11 (SW5084B)
 */
export const POWER_TEST_PADS = [
  { id: 'TP_VGH', name: 'VGH (+28V)', signal: 'VGH', x: 4.58, z: -1.08, volt: '+28.0V DC', desc: 'تست‌پد اصلی ولتاژ VGH کنار R513 و R107. بهترین نقطه لحیم برای سیم قرمز بایپس (+28V).' },
  { id: 'TP_VGL', name: 'VGL (-5V)',  signal: 'VGL', x: 1.62, z: -0.68, volt: '-5.0V DC',  desc: 'تست‌پد اصلی ولتاژ VGL کنار R108 و C105. بهترین نقطه لحیم برای سیم آبی بایپس (-5V).' },
  { id: 'TP_VCC', name: 'VCC (+3.3V)', signal: null, x: 0.65, z: 0.56,  volt: '+3.3V DC',  desc: 'تغذیه دیجیتال منطقی آی‌سی UC1 و EEPROM.' },
  { id: 'TP_HVDD', name: 'HVDD (+7.9V)', signal: null, x: 2.38, z: 1.72, volt: '+7.9V DC', desc: 'نیم‌ولتاژ آنالوگ درایورهای سورس پنل.' },
  { id: 'TP_VDD', name: 'VDD (+15.9V)', signal: null, x: 4.92, z: 0.72,  volt: '+15.9V DC', desc: 'ولتاژ اصلی آنالوگ AVDD/VDD پنل.' },
  { id: 'TP_VIN', name: 'VIN (+12V)', signal: null, x: 2.66, z: 2.46,  volt: '+12.0V DC', desc: 'ولتاژ ورودی ۱۲ ولت پس از فیوز F1.' }
];

/**
 * Key Bypass & Protection Resistors
 */
export const KEY_RESISTORS = [
  {
    id: 'R104',
    name: 'R104 (000 / 0Ω)',
    signal: 'VGH_ODD',
    x: 3.92,
    z: -0.35,
    w: 0.24,
    d: 0.13,
    isBypassResistor: true,
    volt: 'سری روی VGH_ODD',
    desc: 'مقاومت صفر اهمی سری در خروجی VGH_ODD از آی‌سی U11 (SW5084B). با برداشتن این مقاومت، خط VGH_ODD کاملاً از U11 ایزوله می‌شود.',
    tip: 'برای بایپس ایمن و قابل برگشت، R104 را با هیتر یا هویه بردارید و جامپر را به پد سمت خروجی (سمت راست/مسیر پنل) لحیم کنید.'
  },
  {
    id: 'R111',
    name: 'R111 (000 / 0Ω)',
    signal: 'VGH_EVEN',
    x: 3.92,
    z: -0.15,
    w: 0.24,
    d: 0.13,
    isBypassResistor: true,
    volt: 'سری روی VGH_EVEN',
    desc: 'مقاومت صفر اهمی سری در خروجی VGH_EVEN از آی‌سی U11 (SW5084B). با برداشتن این مقاومت، خط VGH_EVEN از U11 ایزوله می‌شود.',
    tip: 'پس از برداشتن R111، پد سمت خروجی آن (یا مستقیماً تست‌پد VGH_EVEN زیر CN4) را با سیم نازک لاکی به VGL یا VGH وصل کنید.'
  },
  {
    id: 'R513',
    name: 'R513 (000 / 0Ω)',
    signal: 'VGH',
    x: 4.46,
    z: -0.84,
    w: 0.22,
    d: 0.12,
    isBypassResistor: false,
    volt: '+28.0V DC',
    desc: 'مقاومت ۰ اهمی مسیر ریل VGH (+28V) در کنار تست‌پد VGH و خازن C101.'
  },
  {
    id: 'R108',
    name: 'R108 (000 / 0Ω)',
    signal: 'VGL',
    x: 1.88,
    z: -0.52,
    w: 0.22,
    d: 0.12,
    isBypassResistor: false,
    volt: '-5.0V DC',
    desc: 'مقاومت ۰ اهمی مسیر ریل VGL (-5V) بین U11 و تست‌پد VGL.'
  },
  {
    id: 'R107',
    name: 'R107 (912 / 9.1kΩ)',
    signal: 'VGH',
    x: 4.98,
    z: -0.96,
    w: 0.36,
    d: 0.20,
    isBypassResistor: false,
    volt: 'بخش VGH',
    desc: 'مقاومت بزرگ ۹.۱ کیلواهمی (کد 912) در کنار خازن‌های C102/C104 و تست‌پد VGH.'
  }
];

/**
 * 6 Critical Signal Trace Paths (Top Layer & Back/Internal Layer with 3D Copper Vias)
 * Points are [x, z] in board coordinates.
 */
export const TRACE_ROUTES = [
  // 1. VGH_ODD (Orange)
  {
    signal: 'VGH_ODD',
    layer: 'top',
    width: 0.048,
    points: [
      [3.38, -0.35], [3.92, -0.35], [4.18, -0.35], [4.26, -0.60]
    ]
  },
  {
    signal: 'VGH_ODD',
    layer: 'back',
    width: 0.052,
    vias: [[4.26, -0.60], [5.46, -1.78], [-3.73, -1.35]],
    points: [
      [4.26, -0.60], [4.26, -1.35], [-3.73, -1.35]
    ]
  },
  {
    signal: 'VGH_ODD',
    layer: 'back',
    width: 0.048,
    points: [
      [4.26, -1.35], [5.46, -1.35], [5.46, -1.78]
    ]
  },
  {
    signal: 'VGH_ODD',
    layer: 'top',
    width: 0.046,
    points: [
      [-3.73, -1.35], [-3.73, -2.02], [-3.73, -2.42]
    ]
  },
  {
    signal: 'VGH_ODD',
    layer: 'top',
    width: 0.046,
    points: [
      [5.46, -1.78], [5.46, -2.42]
    ]
  },

  // 2. VGH_EVEN (Rose / Magenta)
  {
    signal: 'VGH_EVEN',
    layer: 'top',
    width: 0.048,
    points: [
      [3.38, -0.15], [3.92, -0.15], [4.12, -0.15], [4.12, -0.48]
    ]
  },
  {
    signal: 'VGH_EVEN',
    layer: 'back',
    width: 0.052,
    vias: [[4.12, -0.48], [5.66, -1.78], [-3.49, -1.20]],
    points: [
      [4.12, -0.48], [4.12, -1.20], [-3.49, -1.20]
    ]
  },
  {
    signal: 'VGH_EVEN',
    layer: 'back',
    width: 0.048,
    points: [
      [4.12, -1.20], [5.66, -1.20], [5.66, -1.78]
    ]
  },
  {
    signal: 'VGH_EVEN',
    layer: 'top',
    width: 0.046,
    points: [
      [-3.49, -1.20], [-3.49, -1.80], [-3.49, -2.42]
    ]
  },
  {
    signal: 'VGH_EVEN',
    layer: 'top',
    width: 0.046,
    points: [
      [5.66, -1.78], [5.66, -2.42]
    ]
  },

  // 3. VGH (+28V Red)
  {
    signal: 'VGH',
    layer: 'top',
    width: 0.062,
    points: [
      [3.42, -0.02], [4.10, -0.02], [4.46, -0.45], [4.46, -0.84], [4.58, -1.08], [4.98, -0.96]
    ]
  },

  // 4. VGL (-5V Sky Blue)
  {
    signal: 'VGL',
    layer: 'top',
    width: 0.058,
    points: [
      [2.56, 0.05], [2.15, 0.05], [2.15, -0.52], [1.88, -0.52], [1.62, -0.68]
    ]
  },
  {
    signal: 'VGL',
    layer: 'back',
    width: 0.052,
    vias: [[1.62, -0.68], [-3.57, -1.02], [5.58, -1.56]],
    points: [
      [1.62, -0.68], [1.62, -1.02], [-3.57, -1.02]
    ]
  },
  {
    signal: 'VGL',
    layer: 'back',
    width: 0.048,
    points: [
      [1.62, -1.02], [5.58, -1.02], [5.58, -1.56]
    ]
  },
  {
    signal: 'VGL',
    layer: 'top',
    width: 0.046,
    points: [
      [-3.57, -1.02], [-3.57, -2.02], [-3.57, -2.42]
    ]
  },
  {
    signal: 'VGL',
    layer: 'top',
    width: 0.046,
    points: [
      [5.58, -1.56], [5.58, -2.42]
    ]
  },

  // 5. CLK1-CLK6 Bus (Green)
  {
    signal: 'CLK',
    layer: 'top',
    width: 0.042,
    points: [
      [2.85, -0.18], [2.85, -0.72], [2.42, -0.72]
    ]
  },
  {
    signal: 'CLK',
    layer: 'back',
    width: 0.068,
    vias: [[2.42, -0.72], [-3.95, -1.52], [5.22, -1.72]],
    points: [
      [2.42, -0.72], [2.42, -1.52], [-3.95, -1.52]
    ]
  },
  {
    signal: 'CLK',
    layer: 'back',
    width: 0.062,
    points: [
      [2.42, -1.52], [5.22, -1.52], [5.22, -1.72]
    ]
  },
  {
    signal: 'CLK',
    layer: 'top',
    width: 0.036,
    points: [[-3.65, -1.52], [-3.65, -1.80], [-3.65, -2.42]]
  },
  {
    signal: 'CLK',
    layer: 'top',
    width: 0.036,
    points: [[-3.81, -1.52], [-3.81, -1.80], [-3.81, -2.42]]
  },
  {
    signal: 'CLK',
    layer: 'top',
    width: 0.036,
    points: [[-3.97, -1.52], [-3.97, -1.80], [-3.97, -2.42]]
  },
  {
    signal: 'CLK',
    layer: 'top',
    width: 0.036,
    points: [[-4.13, -1.52], [-4.13, -1.80], [-4.13, -2.42]]
  },
  {
    signal: 'CLK',
    layer: 'top',
    width: 0.045,
    points: [[5.22, -1.72], [5.22, -2.42]]
  },

  // 6. VST / VCOM (Purple)
  {
    signal: 'VST_VCOM',
    layer: 'back',
    width: 0.045,
    vias: [[3.20, -0.68], [-3.33, -1.66], [5.80, -1.66]],
    points: [
      [3.20, -0.68], [3.20, -1.66], [-3.33, -1.66]
    ]
  },
  {
    signal: 'VST_VCOM',
    layer: 'back',
    width: 0.042,
    points: [
      [3.20, -1.66], [5.80, -1.66]
    ]
  },
  {
    signal: 'VST_VCOM',
    layer: 'top',
    width: 0.040,
    points: [[-3.33, -1.66], [-3.33, -1.80], [-3.33, -2.42]]
  },
  {
    signal: 'VST_VCOM',
    layer: 'top',
    width: 0.040,
    points: [[-3.26, -1.66], [-3.26, -2.02], [-3.26, -2.42]]
  },
  {
    signal: 'VST_VCOM',
    layer: 'top',
    width: 0.040,
    points: [[5.80, -1.66], [5.80, -2.42]]
  }
];

export const CAMERA_PRESETS = {
  iso:   { pos: [0.6, 11.2, 9.2],   target: [0.4, 0, -0.1] },
  top2d: { pos: [0.0, 15.6, 0.02],  target: [0.0, 0, 0.0] },
  cn4:   { pos: [-3.8, 4.4, -0.3],  target: [-3.9, 0, -2.1] },
  u11:   { pos: [3.2, 4.8, 2.2],    target: [3.3, 0, -0.2] },
  cn3:   { pos: [4.6, 4.8, -0.2],   target: [4.8, 0, -2.2] },
  power: { pos: [-0.2, 5.4, 4.6],   target: [0.1, 0, 1.8] },
  back:  { pos: [0.0, -13.5, 4.8],  target: [0.0, 0, 0.0] }
};
