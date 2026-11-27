export type City = {
  id: string;
  name: string;
  region: string;
  longitude: number;
};

export const CITIES: City[] = [
  { id: 'beijing', name: '北京', region: '北京', longitude: 116.41 },
  { id: 'tianjin', name: '天津', region: '天津', longitude: 117.2 },
  { id: 'shanghai', name: '上海', region: '上海', longitude: 121.47 },
  { id: 'chongqing', name: '重庆', region: '重庆', longitude: 106.55 },
  { id: 'shijiazhuang', name: '石家庄', region: '河北', longitude: 114.51 },
  { id: 'tangshan', name: '唐山', region: '河北', longitude: 118.18 },
  { id: 'taiyuan', name: '太原', region: '山西', longitude: 112.55 },
  { id: 'hohhot', name: '呼和浩特', region: '内蒙古', longitude: 111.75 },
  { id: 'shenyang', name: '沈阳', region: '辽宁', longitude: 123.43 },
  { id: 'dalian', name: '大连', region: '辽宁', longitude: 121.62 },
  { id: 'changchun', name: '长春', region: '吉林', longitude: 125.32 },
  { id: 'harbin', name: '哈尔滨', region: '黑龙江', longitude: 126.53 },
  { id: 'nanjing', name: '南京', region: '江苏', longitude: 118.8 },
  { id: 'suzhou', name: '苏州', region: '江苏', longitude: 120.62 },
  { id: 'wuxi', name: '无锡', region: '江苏', longitude: 120.3 },
  { id: 'hangzhou', name: '杭州', region: '浙江', longitude: 120.16 },
  { id: 'ningbo', name: '宁波', region: '浙江', longitude: 121.55 },
  { id: 'wenzhou', name: '温州', region: '浙江', longitude: 120.7 },
  { id: 'hefei', name: '合肥', region: '安徽', longitude: 117.23 },
  { id: 'fuzhou', name: '福州', region: '福建', longitude: 119.3 },
  { id: 'xiamen', name: '厦门', region: '福建', longitude: 118.09 },
  { id: 'nanchang', name: '南昌', region: '江西', longitude: 115.86 },
  { id: 'jinan', name: '济南', region: '山东', longitude: 117.12 },
  { id: 'qingdao', name: '青岛', region: '山东', longitude: 120.38 },
  { id: 'yantai', name: '烟台', region: '山东', longitude: 121.45 },
  { id: 'zhengzhou', name: '郑州', region: '河南', longitude: 113.63 },
  { id: 'luoyang', name: '洛阳', region: '河南', longitude: 112.45 },
  { id: 'wuhan', name: '武汉', region: '湖北', longitude: 114.31 },
  { id: 'yichang', name: '宜昌', region: '湖北', longitude: 111.29 },
  { id: 'changsha', name: '长沙', region: '湖南', longitude: 112.94 },
  { id: 'guangzhou', name: '广州', region: '广东', longitude: 113.26 },
  { id: 'shenzhen', name: '深圳', region: '广东', longitude: 114.06 },
  { id: 'zhuhai', name: '珠海', region: '广东', longitude: 113.58 },
  { id: 'foshan', name: '佛山', region: '广东', longitude: 113.12 },
  { id: 'dongguan', name: '东莞', region: '广东', longitude: 113.75 },
  { id: 'shantou', name: '汕头', region: '广东', longitude: 116.68 },
  { id: 'nanning', name: '南宁', region: '广西', longitude: 108.37 },
  { id: 'guilin', name: '桂林', region: '广西', longitude: 110.29 },
  { id: 'haikou', name: '海口', region: '海南', longitude: 110.32 },
  { id: 'sanya', name: '三亚', region: '海南', longitude: 109.51 },
  { id: 'chengdu', name: '成都', region: '四川', longitude: 104.07 },
  { id: 'mianyang', name: '绵阳', region: '四川', longitude: 104.68 },
  { id: 'guiyang', name: '贵阳', region: '贵州', longitude: 106.63 },
  { id: 'kunming', name: '昆明', region: '云南', longitude: 102.71 },
  { id: 'dali', name: '大理', region: '云南', longitude: 100.27 },
  { id: 'lhasa', name: '拉萨', region: '西藏', longitude: 91.11 },
  { id: 'xian', name: '西安', region: '陕西', longitude: 108.94 },
  { id: 'lanzhou', name: '兰州', region: '甘肃', longitude: 103.83 },
  { id: 'xining', name: '西宁', region: '青海', longitude: 101.78 },
  { id: 'yinchuan', name: '银川', region: '宁夏', longitude: 106.23 },
  { id: 'urumqi', name: '乌鲁木齐', region: '新疆', longitude: 87.62 },
  { id: 'kashgar', name: '喀什', region: '新疆', longitude: 75.99 },
  { id: 'hongkong', name: '香港', region: '香港', longitude: 114.17 },
  { id: 'macau', name: '澳门', region: '澳门', longitude: 113.54 },
  { id: 'taipei', name: '台北', region: '台湾', longitude: 121.56 },
  { id: 'kaohsiung', name: '高雄', region: '台湾', longitude: 120.3 },
];

export function findCity(id: string | null): City | undefined {
  if (!id) return undefined;
  return CITIES.find((c) => c.id === id);
}
