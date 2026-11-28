// Hindi strings and anatomical terms need review by a Hindi-speaking clinician before release.
export const SYSTEMS: { id: string; en: string; hi: string }[] = [
  { id: 'All', en: 'All organs', hi: 'सभी अंग' },
  { id: 'Skeletal', en: 'Skeletal', hi: 'कंकाल' },
  { id: 'Digestive', en: 'Digestive', hi: 'पाचन' },
  { id: 'Cardiovascular', en: 'Circulatory', hi: 'रक्त संचार' },
  { id: 'Respiratory', en: 'Respiratory', hi: 'श्वसन' },
  { id: 'Nervous', en: 'Nervous', hi: 'तंत्रिका' },
  { id: 'Urogenital', en: 'Urinary & repro.', hi: 'मूत्र व प्रजनन' },
  { id: 'Muscular', en: 'Muscles (partial)', hi: 'पेशियाँ (आंशिक)' },
  { id: 'Endocrine', en: 'Endocrine', hi: 'अंतःस्रावी' },
  { id: 'Lymphatic', en: 'Lymphatic', hi: 'लसीका' },
];
export const REGIONS = [
  { id: 'All', en: 'Whole body', hi: 'पूरा शरीर' },
  { id: 'Head', en: 'Head', hi: 'सिर' },
  { id: 'Trunk', en: 'Trunk', hi: 'धड़' },
  { id: 'Upper Limbs', en: 'Arms', hi: 'भुजाएँ' },
  { id: 'Lower Limbs', en: 'Legs', hi: 'पैर' },
];
export const T = {
  title: { en: 'Anatomy Explorer', hi: 'शरीर रचना' },
  search: { en: 'Search organ or bone', hi: 'अंग या हड्डी खोजें' },
  reset: { en: 'Reset', hi: 'रीसेट' },
  body: { en: 'Body shell', hi: 'बाहरी शरीर' },
  labels: { en: 'Labels', hi: 'नाम' },
  explode: { en: 'Spread apart', hi: 'अलग करें' },
  front: { en: 'Front', hi: 'सामने' }, back: { en: 'Back', hi: 'पीछे' },
  left: { en: 'Left', hi: 'बायाँ' }, right: { en: 'Right', hi: 'दायाँ' }, top: { en: 'Top', hi: 'ऊपर' },
  isolate: { en: 'Isolate', hi: 'केवल यह' }, showAll: { en: 'Show all', hi: 'सब दिखाएँ' },
  hide: { en: 'Hide', hi: 'छिपाएँ' }, close: { en: 'Close', hi: 'बंद करें' },
  system: { en: 'System', hi: 'तंत्र' }, source: { en: 'Source meshes', hi: 'स्रोत मॉडल' },
  noText: { en: 'No reviewed description yet.', hi: 'अभी कोई जाँचा हुआ विवरण उपलब्ध नहीं है।' },
  safety: { en: 'Educational model of male reference anatomy. Not for diagnosis.', hi: 'पुरुष संदर्भ शरीर का शैक्षिक मॉडल। निदान के लिए नहीं।' },
  missing: { en: 'Lungs, thyroid and spinal cord are placed approximately.', hi: 'फेफड़े, थायरॉइड और मेरुरज्जु की स्थिति अनुमानित है।' },
  controls: { en: 'View', hi: 'दृश्य' },
  loading: { en: 'Loading 3D anatomy…', hi: '3D मॉडल लोड हो रहा है…' },
  failed: { en: 'The 3D view could not start on this device. You can still search and read about structures.', hi: 'इस डिवाइस पर 3D दृश्य नहीं चला। आप फिर भी अंग खोज सकते हैं।' },
} as const;
