// Prints gcsim configs for the verification teams and this engine's per-hit averages (all buffs at defaults).
import { it } from 'vitest'
import { artifactStatsOf } from '../engine/kqms'
import { buffCtx, computeTeamStats } from '../engine/aggregate'
import { evalHit, transformativeHit } from '../engine/damage'
import { getKit } from '../engine/registry'
import { hitTalentLevel } from '../kits/util'
import { GC_WEAPON, teamHydro, teamLB, teamLC, teamMavuika, teamNational, teamArle, teamSkirk, teamChasca, teamNatlan2, teamFontaine, teamB10, teamB11, teamB12, teamB13, teamB14, teamB15, teamNilou, teamChev, teamGeoPlunge, teamB17, teamB18, teamB19, teamVarka, teamDurin, teamSandrone, teamHexerei, teamOdette, teamVesna, teamPrune, teamCynoSc, teamWrioSc, teamWrioNoSc, teamRazor, teamIfa, teamNodKrai2, teamVody, teamNoelle, teamG1, teamG2, teamG3, teamG4, teamG5, teamG6, teamG7, teamG8, teamTravDendro, teamHuTao, teamArleOverload, teamAlhaithamQuicken, teamAyakaFreeze, teamHyperbloom, teamClorinde, teamNavia, teamLyney, teamWanderer, teamGanyuMelt, teamEula, teamYoimiya } from './gcsimTeams'

const KEY: Record<string, string> = { heal_: 'heal', hp: 'hp', hp_: 'hp%', atk: 'atk', atk_: 'atk%', def: 'def', def_: 'def%', eleMas: 'em', enerRech_: 'er', critRate_: 'cr', critDMG_: 'cd', geo_dmg_: 'geo%', hydro_dmg_: 'hydro%', electro_dmg_: 'electro%', dendro_dmg_: 'dendro%', pyro_dmg_: 'pyro%', cryo_dmg_: 'cryo%', anemo_dmg_: 'anemo%', physical_dmg_: 'phys%' }

for (const [name, make] of [['LC', teamLC], ['LB', teamLB], ['MAV', teamMavuika], ['HYDRO', teamHydro], ['NAT', teamNational], ['ARLE', teamArle], ['SKIRK', teamSkirk], ['CHASCA', teamChasca], ['NATLAN2', teamNatlan2], ['FONT', teamFontaine], ['B10', teamB10], ['B11', teamB11], ['B12', teamB12], ['B13', teamB13], ['B14', teamB14], ['B15', teamB15], ['NILOU', teamNilou], ['CHEV', teamChev], ['GEOPL', teamGeoPlunge], ['B17', teamB17], ['B18', teamB18], ['B19', teamB19], ['VARKA', teamVarka], ['DURIN', teamDurin], ['SANDRONE', teamSandrone], ['HEX', teamHexerei], ['ODETTE', teamOdette], ['VESNA', teamVesna], ['PRUNE', teamPrune], ['CYNOSC', teamCynoSc], ['WRIOSC', teamWrioSc], ['WRIONOSC', teamWrioNoSc], ['RAZOR', teamRazor], ['IFA', teamIfa], ['NK2', teamNodKrai2], ['VODY', teamVody], ['NOELLE', teamNoelle], ['G1', teamG1], ['G2', teamG2], ['G3', teamG3], ['G4', teamG4], ['G5', teamG5], ['G6', teamG6], ['G7', teamG7], ['G8', teamG8], ['TRAVD', teamTravDendro], ['HUTAO', teamHuTao], ['ARLEOL', teamArleOverload], ['HAITHAM', teamAlhaithamQuicken], ['AYAKA', teamAyakaFreeze], ['HYPER', teamHyperbloom], ['CLORINDE', teamClorinde], ['NAVIA', teamNavia], ['LYNEY', teamLyney], ['WANDERER', teamWanderer], ['GANYU', teamGanyuMelt], ['EULA', teamEula], ['YOIMIYA', teamYoimiya]] as const) it(`team ${name}`, () => {
  const team = make()
  const lines = team.members.map((m) => {
    const k = ({ KaedeharaKazuha: 'kazuha', RaidenShogun: 'raiden', HuTao: 'hutao', KamisatoAyaka: 'ayaka', KamisatoAyato: 'ayato', Tartaglia: 'childe', YaeMiko: 'yaemiko', SangonomiyaKokomi: 'kokomi', AratakiItto: 'itto', YunJin: 'yunjin', KujouSara: 'sara', YumemizukiMizuki: 'mizuki', ShikanoinHeizou: 'heizou', KukiShinobu: 'kuki', LanYan: 'lanyan', TravelerDendro: 'travelerdendro' } as Record<string, string>)[m.key] ?? m.key.toLowerCase()
    const st = artifactStatsOf(m.artifacts)
    return [
      `${k} char lvl=90/90 cons=${m.constellation} talent=${m.talents.auto},${m.talents.skill},${m.talents.burst};`,
      `${k} add weapon="${GC_WEAPON[m.weapon.key]}" refine=1 lvl=${m.weapon.level}/${m.weapon.level};`,
      `${k} add stats ${Object.entries(st).map(([a, v]) => `${KEY[a]}=${+v.toFixed(4)}`).join(' ')};`,
    ].join('\n')
  })
  console.log('GCSIM\n' + lines.join('\n'))
  const ts = computeTeamStats(team)
  const out: string[] = []
  team.members.forEach((m, i) => {
    const kit = getKit(m.key)!
    const bc = buffCtx(team, ts, i)
    for (const h of kit.hits) {
      if (h.enabled && !h.enabled(bc)) continue
      const r = evalHit(h, ts.total[i], h.extra?.(bc), hitTalentLevel(m, kit, h.talent, ts.total[i]), team.enemy, m.level, h.special?.(bc) ?? 1)
      out.push(`${m.key}.${h.id} avg ${Math.round(r.avg)}`)
    }
    if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.TRANS) for (const r of ['bloom', 'swirl', 'burning', 'overloaded'] as const) out.push(`${m.key}.${r} ${Math.round(transformativeHit(ts.total[i], r, m.level, team.enemy, r === 'swirl' ? 'pyro' : undefined))}`)
    out.push(`${m.key} STATS atk=${ts.total[i].atk.toFixed(1)} hp=${ts.total[i].hp.toFixed(0)} em=${(ts.total[i].eleMas ?? 0).toFixed(1)} cr=${ts.total[i].critRate_.toFixed(4)} cd=${ts.total[i].critDMG_.toFixed(4)}`)
  })
  console.log('MINE\n' + out.join('\n'))
})
