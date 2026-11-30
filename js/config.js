export const BIOME_ORDER = ['emerald', 'sakura', 'amber', 'aurora', 'nebula', 'magma', 'aether', 'astral'];

export const BIOMES = {
  emerald: {
    id: 'emerald', index: 1, name: '翡翠星域', enName: 'Emerald Terra', unlockCount: 0,
    desc: '生機盎然的翠綠林海與蔚藍海洋',
    accentHex: '#34d399', accentGlow: 'rgba(52, 211, 153, 0.38)', dotClass: 'bg-emerald-400',
    badgeBg: 'rgba(16, 185, 129, 0.2)', badgeBorder: 'rgba(52, 211, 153, 0.35)', badgeText: '#6ee7b7',
    waterColor: 0x22a6c7, waterEmissive: 0x063042,
    lushLow: 0x2f8f5b, lushMid: 0x43b56c, lushHigh: 0x76d687,
    treePalettes: [0x1f7a4c, 0x2d9c5e, 0x48be72],
    flowerColors: [0xfde047, 0xf472b6, 0x38bdf8, 0xfb923c],
    haloColor: 0x34d399, ringColor: 0x6ee7b7, flagColor: 0x10b981,
    floraStyle: 'forest', particleColor: 0xfef08a
  },
  sakura: {
    id: 'sakura', index: 2, name: '櫻花星域', enName: 'Sakura Bloom', unlockCount: 0,
    desc: '終年飄落粉櫻與春風的浪漫星球',
    accentHex: '#f472b6', accentGlow: 'rgba(244, 114, 182, 0.38)', dotClass: 'bg-pink-400',
    badgeBg: 'rgba(236, 72, 153, 0.2)', badgeBorder: 'rgba(244, 114, 182, 0.35)', badgeText: '#f9a8d4',
    waterColor: 0x4f9be8, waterEmissive: 0x162a52,
    lushLow: 0x4a8c6f, lushMid: 0x6cb588, lushHigh: 0xf4b6cf,
    treePalettes: [0xf9a8d4, 0xf472b6, 0xfbcfe8],
    flowerColors: [0xffffff, 0xfda4af, 0xfde047, 0xe879f9],
    haloColor: 0xf472b6, ringColor: 0xfbcfe8, flagColor: 0xec4899,
    floraStyle: 'sakura', particleColor: 0xfbcfe8
  },
  amber: {
    id: 'amber', index: 3, name: '琥珀綠洲', enName: 'Amber Oasis', unlockCount: 4,
    desc: '金色沙丘、琥珀晶石與翡翠泉水交織',
    accentHex: '#fbbf24', accentGlow: 'rgba(251, 191, 36, 0.38)', dotClass: 'bg-amber-400',
    badgeBg: 'rgba(245, 158, 11, 0.2)', badgeBorder: 'rgba(251, 191, 36, 0.35)', badgeText: '#fcd34d',
    waterColor: 0x22b8cf, waterEmissive: 0x0b3a44,
    lushLow: 0xb08a38, lushMid: 0xd9a74a, lushHigh: 0xf2cb6b,
    treePalettes: [0x65a30d, 0x84cc16, 0xd97706],
    flowerColors: [0xf97316, 0xfef08a, 0xf43f5e, 0xffffff],
    haloColor: 0xfbbf24, ringColor: 0xfde68a, flagColor: 0xf59e0b,
    floraStyle: 'oasis', particleColor: 0xfde68a
  },
  aurora: {
    id: 'aurora', index: 4, name: '極光冰原', enName: 'Aurora Glacier', unlockCount: 9,
    desc: '冰晶針葉林與霓虹極光籠罩的雪白世界',
    accentHex: '#38bdf8', accentGlow: 'rgba(56, 189, 248, 0.4)', dotClass: 'bg-sky-400',
    badgeBg: 'rgba(14, 165, 233, 0.2)', badgeBorder: 'rgba(56, 189, 248, 0.35)', badgeText: '#7dd3fc',
    waterColor: 0x0284c7, waterEmissive: 0x082f49,
    lushLow: 0x3b82f6, lushMid: 0x7dd3fc, lushHigh: 0xe0f2fe,
    treePalettes: [0x2dd4bf, 0x38bdf8, 0x93c5fd],
    flowerColors: [0xc084fc, 0x67e8f9, 0xffffff, 0x34d399],
    haloColor: 0x38bdf8, ringColor: 0xa5f3fc, flagColor: 0x0ea5e9,
    floraStyle: 'crystal', particleColor: 0x67e8f9
  },
  nebula: {
    id: 'nebula', index: 5, name: '星雲珊瑚', enName: 'Nebula Reef', unlockCount: 15,
    desc: '霓虹發光珊瑚礁與紫羅蘭星海',
    accentHex: '#c084fc', accentGlow: 'rgba(192, 132, 252, 0.42)', dotClass: 'bg-purple-400',
    badgeBg: 'rgba(168, 85, 247, 0.2)', badgeBorder: 'rgba(192, 132, 252, 0.38)', badgeText: '#d8b4fe',
    waterColor: 0x6d28d9, waterEmissive: 0x2e1065,
    lushLow: 0x4c1d95, lushMid: 0x9333ea, lushHigh: 0xf472b6,
    treePalettes: [0xe879f9, 0x22d3ee, 0xfb7185],
    flowerColors: [0x22d3ee, 0xfde047, 0xf472b6, 0xa855f7],
    haloColor: 0xc084fc, ringColor: 0xf0abfc, flagColor: 0xa855f7,
    floraStyle: 'coral', particleColor: 0xe879f9
  },
  magma: {
    id: 'magma', index: 6, name: '熔岩鍛爐', enName: 'Magma Forge', unlockCount: 22,
    desc: '黑曜岩脈、炙熱熔岩河與火焰晶柱',
    accentHex: '#fb923c', accentGlow: 'rgba(251, 146, 60, 0.42)', dotClass: 'bg-orange-400',
    badgeBg: 'rgba(249, 115, 22, 0.22)', badgeBorder: 'rgba(251, 146, 60, 0.38)', badgeText: '#fdba74',
    waterColor: 0xea580c, waterEmissive: 0x9a3412,
    lushLow: 0x3f2e2b, lushMid: 0x7c2d12, lushHigh: 0xf97316,
    treePalettes: [0xf97316, 0xef4444, 0xfacc15],
    flowerColors: [0xfef08a, 0xf97316, 0xef4444, 0xffffff],
    haloColor: 0xf97316, ringColor: 0xfdba74, flagColor: 0xea580c,
    floraStyle: 'volcanic', particleColor: 0xfb923c
  },
  aether: {
    id: 'aether', index: 7, name: '浮空秘境', enName: 'Aether Canopy', unlockCount: 30,
    desc: '雲海之上的青碧浮島與風鈴巨木',
    accentHex: '#2dd4bf', accentGlow: 'rgba(45, 212, 191, 0.42)', dotClass: 'bg-teal-400',
    badgeBg: 'rgba(20, 184, 166, 0.2)', badgeBorder: 'rgba(45, 212, 191, 0.38)', badgeText: '#5eead4',
    waterColor: 0x5eead4, waterEmissive: 0x115e59,
    lushLow: 0x0f766e, lushMid: 0x2dd4bf, lushHigh: 0xccfbf1,
    treePalettes: [0x14b8a6, 0x34d399, 0xa7f3d0],
    flowerColors: [0xffffff, 0xfef08a, 0x67e8f9, 0xf9a8d4],
    haloColor: 0x2dd4bf, ringColor: 0x99f6e4, flagColor: 0x14b8a6,
    floraStyle: 'aether', particleColor: 0x99f6e4
  },
  astral: {
    id: 'astral', index: 8, name: '星辰聖殿', enName: 'Astral Sanctum', unlockCount: 40,
    desc: '古老星軌方尖碑與黃金星塵環繞的秘境',
    accentHex: '#facc15', accentGlow: 'rgba(250, 204, 21, 0.45)', dotClass: 'bg-yellow-300',
    badgeBg: 'rgba(234, 179, 8, 0.22)', badgeBorder: 'rgba(250, 204, 21, 0.42)', badgeText: '#fef08a',
    waterColor: 0x312e81, waterEmissive: 0x1e1b4b,
    lushLow: 0x1e1b4b, lushMid: 0x4338ca, lushHigh: 0xfde047,
    treePalettes: [0xfacc15, 0x818cf8, 0xe0e7ff],
    flowerColors: [0xfef08a, 0xffffff, 0x818cf8, 0xf472b6],
    haloColor: 0xfacc15, ringColor: 0xfef08a, flagColor: 0xeab308,
    floraStyle: 'astral', particleColor: 0xfef08a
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
