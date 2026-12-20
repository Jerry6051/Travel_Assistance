# 景点雷达 Travel Finder

输入一个国外城市或地点，列出附近的热门景点和小众景点。景点来自英文维基百科，中文名、中文简介和中文维基链接来自 Wikidata，不需要 API key。

Type a city abroad and get popular and lesser-known sights nearby. Places come from English Wikipedia; Chinese names and descriptions come from Wikidata. No API key needed.

## 运行 / Run

```bash
npm install
npm run dev      # 打开终端里显示的地址 / open the printed URL
npm test
npm run build
```

## 原理 / How it works

1. 用维基百科搜索把地名换成坐标（中文输入先查中文维基）。
2. 在坐标 10 km 内查英文维基词条（勾选“扩大范围”会再查周围 4 个点），再按 Wikidata ID 取简体中文名和简介，没有中文的显示英文。
3. 过滤车站、学校、医院、历史事件等不是景点的词条。
4. 热度 = 英文词条近 30 天浏览量。前 10 名是热门；剩下有照片、有介绍、浏览量不太低的进入小众候选，滑块决定取哪一段。

## 已知限制 / Limits

- 中国大陆访问维基百科需要代理。
- 维基浏览量只是热度的近似值；越冷门的景点越可能没有中文名。
- 过滤靠关键词，偶尔会漏掉或误杀，规则在 `src/rank.ts`。
