export interface RawPlace {
  pageid: number
  title: string
  description: string
  thumb?: string
  lat: number
  lon: number
  views: number
  qid?: string
  url: string
}

export interface ZhInfo {
  label?: string
  description?: string
  url?: string
}

export interface Place {
  key: string
  title: string
  description: string
  zhTitle?: string
  zhDescription?: string
  text: string
  thumb?: string
  lat: number
  lon: number
  views: number
  links: { en: string; zh?: string }
}

export interface Center {
  key: string
  title: string
  lat: number
  lon: number
}
