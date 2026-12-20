import { describe, expect, it } from 'vitest'
import { isCandidate, partOfFamous } from './rank'
import type { Place } from './types'

const img = 'https://example.org/a.jpg'
const p = (title: string, description = '', extra: Partial<Place> = {}): Place => ({
  key: title, title, description, text: `${title} ${description}`, thumb: img, lat: 50.94, lon: 6.96, views: 100,
  links: { en: '' }, ...extra,
})

describe('real Cologne articles', () => {
  const dropped: [string, string][] = [
    ['2004 Cologne bombing', 'Bombing in a Turkish area of Cologne, Germany'],
    ['Bombing of Cologne in World War II', ''],
    ['2015–16 New Year\'s Eve sexual assaults', 'Mass sexual assaults mostly in Cologne and by North African men'],
    ['Battle of Cologne', '716 battle in modern Germany'],
    ['Cisrhenian Republic', 'Proposed French client state in 1797'],
    ['Eurovision Young Musicians 2016', 'Classical music competition'],
    ['Cologne Carnival', 'Annual carnival in Cologne, Germany'],
    ['A-Musik', 'German record label'],
    ['Safi Airways', 'Airline in Afghanistan (2006–2016)'],
    ['Archdiocese of Cologne', 'Roman Catholic ecclesiastical territory in Germany'],
    ['Innenstadt, Cologne', 'Borough of Cologne in North Rhine-Westphalia, Germany'],
    ['Koelnmesse', 'Exhibition centre in Cologne, Germany'],
    ['Disch-House', 'Office building designed by Bruno Paul'],
    ['Excelsior Hotel Ernst', 'Hotel in Cologne, Germany'],
    ['Jawne', 'Reformrealgymnasium school in Germany'],
    ['Köln Hauptbahnhof', 'Railway station in Cologne, North Rhine-Westphalia, Germany'],
    ['Deutzer Freiheit station', 'Interchange station'],
    ['1. FC Köln', 'Association football club in Germany'],
    ['Ford Germany', 'German car manufacturer'],
    ['4711', 'German cologne'],
    ['Cologne Lowland', 'Area of Germany'],
    ['Glockengasse Synagogue', 'Destroyed synagogue in Cologne, Germany'],
  ]
  it.each(dropped)('drops %s', (title, desc) => {
    expect(isCandidate(p(title, desc))).toBe(false)
  })

  const kept: [string, string][] = [
    ['Basilica of St. Ursula, Cologne', 'Church building in Altstadt-Nord, Germany'],
    ['Schnütgen Museum', 'Museum of medieval Christian religious art in Cologne, Germany'],
    ['Deutz Suspension Bridge', 'Bridge in Cologne, Germany'],
    ['Hänneschen-Theater', 'Puppet theater in Cologne, germany'],
    ['Erich Klibansky Platz', 'Public square in Cologne, Germany'],
    ['Memorial to gay and lesbian victims of National Socialism', 'Memorial of LGBT victims of Nazi Germany'],
    ['Cologne Opera', 'Building in North Rhine-Westphalia, Germany'],
    ['Linneper Hof', 'German mansion'],
    ['Brauerei zur Malzmühle', 'Kölsch brewery in Cologne, Germany'],
    ['Kölner Philharmonie', 'Symphonic concert hall in Cologne, Germany'],
    ['Duffesbach', 'River in Germany'],
    ['Schildergasse', ''],
    ['Rheinauhafen', ''],
  ]
  it.each(kept)('keeps %s', (title, desc) => {
    expect(isCandidate(p(title, desc))).toBe(true)
  })
})

describe('edge cases elsewhere', () => {
  it('keeps places whose names only sound like events or non-sights', () => {
    expect(isCandidate(p('Battle Abbey', 'Abbey in East Sussex, England'))).toBe(true)
    expect(isCandidate(p('Verona Arena', 'Roman amphitheatre in Verona, Italy'))).toBe(true)
    expect(isCandidate(p('South Bank', 'Entertainment and commercial district in central London'))).toBe(true)
    expect(isCandidate(p('Riverside walk', 'Promenade on the southern bank of the Rhine'))).toBe(true)
  })

  it('keeps memorials and museums about events or old institutions', () => {
    expect(isCandidate(p('Keupstraße memorial', 'Memorial to the victims of the 2004 Cologne bombing'))).toBe(true)
    expect(isCandidate(p('Railway Museum', 'Museum in a former railway station'))).toBe(true)
  })

  it('drops events titled by year even if the description names a building', () => {
    expect(isCandidate(p('2019 Notre-Dame de Paris fire', 'Fire at Notre-Dame cathedral in Paris'))).toBe(false)
  })

  it('drops Chinese-only event labels', () => {
    expect(isCandidate(p('Something', '', { zhTitle: '2004年科隆爆炸案', thumb: undefined }))).toBe(false)
  })

  it('drops articles with a description that shows no sign of being a place to visit', () => {
    expect(isCandidate(p('Shrine of the Three Kings', 'Reliquary of the Biblical Magi'))).toBe(true)
    expect(isCandidate(p('Judensau', 'Antisemitism in Germany'))).toBe(false)
  })
})

describe('real Kyoto articles', () => {
  it.each([
    ['Hōgen rebellion', 'Brief Japanese clan conflict in 1156'],
    ['Ikedaya incident', '1864 violent confrontation between shishi political activists and police in Kyoto, Japan'],
    ['Siege of Sanjō Palace', '1160 siege, inciting incident of the Heiji Rebellion'],
    ['Kanki famine', 'Worst famine in Japanese history'],
    ['Timeline of Kyoto', ''],
    ['Kyoto Prefectural University of Medicine', ''],
    ['Kyoto City Fire Department', 'Fire department of Kyoto City, Japan'],
  ])('drops %s', (title, desc) => expect(isCandidate(p(title, desc))).toBe(false))

  it.each([
    ['Ichiriki Chaya', 'Ochaya in Kyoto'],
    ['Kyoto Art Center', 'Art center'],
    ['Salon de thé François', 'Cafe in Kyoto, Japan'],
    ['Rohm Theatre Kyoto', ''],
    ['Rokkaku-dō', 'Buddhist temple in Nakagyo-ku, Kyoto, Japan'],
  ])('keeps %s', (title, desc) => expect(isCandidate(p(title, desc))).toBe(true))
})

describe('partOfFamous', () => {
  const famous = [p('Cologne Cathedral', 'Historic church in Cologne, Germany'), p('Great St. Martin Church, Cologne', 'Church')]
  it('hides pieces of a famous sight', () => {
    expect(partOfFamous(p('Petersglocke', 'Biggest bell in Cologne Cathedral'), famous)).toBe(true)
    expect(partOfFamous(p('Cologne Cathedral Window', 'Stained-glass window in Cologne cathedral'), famous)).toBe(true)
  })
  it('keeps separate places that merely share a word', () => {
    expect(partOfFamous(p('Cathedral Bridge', 'Former road and rail bridge in Cologne, Germany'), famous)).toBe(false)
    expect(partOfFamous(p('St. Andrew\'s Church, Cologne', 'Church in Cologne, Germany'), famous)).toBe(false)
  })
})
