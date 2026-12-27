export const AREAS = ['全上海','黄浦','徐汇','长宁','静安','普陀','虹口','杨浦','闵行','宝山','嘉定','浦东','金山','松江','青浦','奉贤','崇明'];

export const CUISINES = ['火锅','烧烤','本帮菜','日料','西餐','韩料','东南亚菜','小吃夜宵','其他'];

export const DESTINY_CUISINES = CUISINES.filter((cuisine) => cuisine !== '其他');

export const TIME_PRESETS = [
  { value: '12:00', label: '中午 12:00' },
  { value: '18:30', label: '晚上 18:30' },
  { value: '19:30', label: '晚上 19:30' },
  { value: '21:30', label: '夜宵 21:30' },
];

export const LIMIT_TEXT = 40;
export const NO_FREE_TEXT = '收到，小的绝不纠缠。老大哪天有空，随时喊我。';
