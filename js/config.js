export const BIOME_ORDER = ['emerald', 'sakura', 'amber', 'aurora', 'nebula', 'magma', 'aether', 'astral'];

export const BIOMES = {
  emerald: {
    id: 'emerald', index: 1, name: '翡翠星域', enName: 'Emerald Terra', unlockCount: 0,
    desc: '褶皺山脈、針葉林谷地與蔚藍海岸',
    accentHex: '#34d399', accentGlow: 'rgba(52, 211, 153, 0.38)', dotClass: 'bg-emerald-400',
    badgeBg: 'rgba(16, 185, 129, 0.2)', badgeBorder: 'rgba(52, 211, 153, 0.35)', badgeText: '#6ee7b7',
    haloColor: 0x34d399, ringColor: 0x6ee7b7, flagColor: 0x10b981,
    particleColor: 0xfef08a
  },
  sakura: {
    id: 'sakura', index: 2, name: '櫻花星域', enName: 'Sakura Bloom', unlockCount: 0,
    desc: '湖谷、層疊丘陵與開花的櫻樹林',
    accentHex: '#f472b6', accentGlow: 'rgba(244, 114, 182, 0.38)', dotClass: 'bg-pink-400',
    badgeBg: 'rgba(236, 72, 153, 0.2)', badgeBorder: 'rgba(244, 114, 182, 0.35)', badgeText: '#f9a8d4',
    haloColor: 0xf472b6, ringColor: 0xfbcfe8, flagColor: 0xec4899,
    particleColor: 0xfbcfe8
  },
  amber: {
    id: 'amber', index: 3, name: '琥珀綠洲', enName: 'Amber Oasis', unlockCount: 4,
    desc: '風蝕台地、沙丘與碧綠的泉水',
    accentHex: '#fbbf24', accentGlow: 'rgba(251, 191, 36, 0.38)', dotClass: 'bg-amber-400',
    badgeBg: 'rgba(245, 158, 11, 0.2)', badgeBorder: 'rgba(251, 191, 36, 0.35)', badgeText: '#fcd34d',
    haloColor: 0xfbbf24, ringColor: 0xfde68a, flagColor: 0xf59e0b,
    particleColor: 0xfde68a
  },
  aurora: {
    id: 'aurora', index: 4, name: '極光冰原', enName: 'Aurora Glacier', unlockCount: 9,
    desc: '冰川峽灣、冰塔和飄動的極光',
    accentHex: '#38bdf8', accentGlow: 'rgba(56, 189, 248, 0.4)', dotClass: 'bg-sky-400',
    badgeBg: 'rgba(14, 165, 233, 0.2)', badgeBorder: 'rgba(56, 189, 248, 0.35)', badgeText: '#7dd3fc',
    haloColor: 0x38bdf8, ringColor: 0xa5f3fc, flagColor: 0x0ea5e9,
    particleColor: 0x67e8f9
  },
  nebula: {
    id: 'nebula', index: 5, name: '星雲珊瑚', enName: 'Nebula Reef', unlockCount: 15,
    desc: '珊瑚環礁、淺色潟湖與紫羅蘭深海',
    accentHex: '#c084fc', accentGlow: 'rgba(192, 132, 252, 0.42)', dotClass: 'bg-purple-400',
    badgeBg: 'rgba(168, 85, 247, 0.2)', badgeBorder: 'rgba(192, 132, 252, 0.38)', badgeText: '#d8b4fe',
    haloColor: 0xc084fc, ringColor: 0xf0abfc, flagColor: 0xa855f7,
    particleColor: 0xe879f9
  },
  magma: {
    id: 'magma', index: 6, name: '熔岩鍛爐', enName: 'Magma Forge', unlockCount: 22,
    desc: '盾狀火山、玄武岩柱與發光的熔岩裂谷',
    accentHex: '#fb923c', accentGlow: 'rgba(251, 146, 60, 0.42)', dotClass: 'bg-orange-400',
    badgeBg: 'rgba(249, 115, 22, 0.22)', badgeBorder: 'rgba(251, 146, 60, 0.38)', badgeText: '#fdba74',
    haloColor: 0xf97316, ringColor: 0xfdba74, flagColor: 0xea580c,
    particleColor: 0xfb923c
  },
  aether: {
    id: 'aether', index: 7, name: '浮空秘境', enName: 'Aether Canopy', unlockCount: 30,
    desc: '雲海谷地、層狀峭壁與迎風樹冠',
    accentHex: '#2dd4bf', accentGlow: 'rgba(45, 212, 191, 0.42)', dotClass: 'bg-teal-400',
    badgeBg: 'rgba(20, 184, 166, 0.2)', badgeBorder: 'rgba(45, 212, 191, 0.38)', badgeText: '#5eead4',
    haloColor: 0x2dd4bf, ringColor: 0x99f6e4, flagColor: 0x14b8a6,
    particleColor: 0x99f6e4
  },
  astral: {
    id: 'astral', index: 8, name: '星辰聖殿', enName: 'Astral Sanctum', unlockCount: 40,
    desc: '撞擊盆地、金色礦脈與遠古遺跡',
    accentHex: '#facc15', accentGlow: 'rgba(250, 204, 21, 0.45)', dotClass: 'bg-yellow-300',
    badgeBg: 'rgba(234, 179, 8, 0.22)', badgeBorder: 'rgba(250, 204, 21, 0.42)', badgeText: '#fef08a',
    haloColor: 0xfacc15, ringColor: 0xfef08a, flagColor: 0xeab308,
    particleColor: 0xfef08a
  }
};

export const RARITIES = {
  common:     { id: 'common',     label: '常見', weight: 55, color: '#94a3b8', bg: 'rgba(148,163,184,0.18)', border: 'rgba(148,163,184,0.38)' },
  uncommon:   { id: 'uncommon',   label: '少見', weight: 28, color: '#34d399', bg: 'rgba(52,211,153,0.18)',  border: 'rgba(52,211,153,0.4)' },
  rare:       { id: 'rare',       label: '稀有', weight: 12, color: '#a78bfa', bg: 'rgba(167,139,250,0.2)',  border: 'rgba(167,139,250,0.45)' },
  endangered: { id: 'endangered', label: '瀕危', weight: 5,  color: '#fbbf24', bg: 'rgba(251,191,36,0.22)',  border: 'rgba(251,191,36,0.55)' }
};

export function getStageLabel(progress) {
  if (progress <= 0) return '荒蕪星核';
  if (progress < 20) return '微光初現';
  if (progress < 40) return '海洋湧現';
  if (progress < 60) return '嫩芽萌發';
  if (progress < 80) return '茂密生態';
  if (progress < 100) return '雲海繁星';
  return '滿盈天堂';
}
