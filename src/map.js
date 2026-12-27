export const AMAP_NOTE = '仅跳转高德搜索';

export function buildAmapLink(food) {
  let keyword;
  let label;
  if (food?.mode === 'restaurant') {
    keyword = String(food.restaurant ?? '').trim();
    label = '高德搜这家 ↗';
  } else if (food?.mode === 'area') {
    const area = food.area === '全上海' ? '上海' : String(food.area ?? '');
    keyword = `${area} ${food.cuisine} 餐厅`;
    label = '去高德找店 ↗';
  } else if (food?.mode === 'destiny') {
    keyword = `上海 ${food.cuisine} 餐厅`;
    label = '去高德找店 ↗';
  } else {
    throw new Error('Unknown food mode');
  }

  const params = new URLSearchParams();
  params.set('keyword', keyword);
  params.set('city', '310000');
  params.set('view', 'map');
  params.set('src', 'laoda-dinner');
  return { href: `https://uri.amap.com/search?${params.toString()}`, label };
}
