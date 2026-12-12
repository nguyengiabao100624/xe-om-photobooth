import type {
  ArCategoryMeta,
  ArEffectSpec,
  LiveAtmosphereFxId,
} from '@/engine/ar/arTypes';

export const AR_CATEGORIES: readonly ArCategoryMeta[] = [
  { id: 'all', labelVi: 'Tất cả (109)', labelEn: 'All (109)' },
  { id: 'livefx', labelVi: 'Live FX ✨', labelEn: 'Live FX ✨' },
  { id: 'xeom', labelVi: 'Xe Ôm', labelEn: 'Rider' },
  { id: 'glasses', labelVi: 'Kính', labelEn: 'Glasses' },
  { id: 'ears', labelVi: 'Tai Thú', labelEn: 'Ears' },
  { id: 'hats', labelVi: 'Mũ', labelEn: 'Hats' },
  { id: 'crowns', labelVi: 'Vương Miện', labelEn: 'Crowns' },
  { id: 'makeup', labelVi: 'Makeup', labelEn: 'Makeup' },
  { id: 'anime', labelVi: 'Anime', labelEn: 'Anime' },
  { id: 'festive', labelVi: 'Lễ Hội', labelEn: 'Festive' },
  { id: 'checkin', labelVi: 'Chấm Công', labelEn: 'Check-In' },
];

export const LIVE_FX_OPTIONS: ReadonlyArray<{
  id: LiveAtmosphereFxId;
  labelVi: string;
  labelEn: string;
  primary: string;
  secondary: string;
}> = [
  { id: 'none', labelVi: 'Tắt Live FX', labelEn: 'FX Off', primary: '#94a3b8', secondary: '#e2e8f0' },
  { id: 'fx-sakura-fall', labelVi: 'Anh Đào Rơi', labelEn: 'Sakura Fall', primary: '#fb7185', secondary: '#fff1f5' },
  { id: 'fx-hearts-float', labelVi: 'Mưa Tim Bay', labelEn: 'Floating Hearts', primary: '#f43f5e', secondary: '#fda4af' },
  { id: 'fx-stardust', labelVi: 'Bụi Sao Lấp Lánh', labelEn: 'Stardust', primary: '#facc15', secondary: '#ffffff' },
  { id: 'fx-snowfall', labelVi: 'Tuyết Rơi', labelEn: 'Snowfall', primary: '#bae6fd', secondary: '#ffffff' },
  { id: 'fx-bubbles', labelVi: 'Bong Bóng Bay', labelEn: 'Soap Bubbles', primary: '#38bdf8', secondary: '#f472b6' },
  { id: 'fx-butterflies', labelVi: 'Đàn Bướm Bay', labelEn: 'Butterflies', primary: '#ec4899', secondary: '#38bdf8' },
  { id: 'fx-confetti', labelVi: 'Pháo Giấy', labelEn: 'Confetti', primary: '#f43f5e', secondary: '#facc15' },
  { id: 'fx-rainbow-prism', labelVi: 'Cầu Vồng Prism', labelEn: 'Rainbow Prism', primary: '#fb7185', secondary: '#38bdf8' },
  { id: 'fx-gold-bokeh', labelVi: 'Bokeh Vàng Đêm', labelEn: 'Gold Bokeh', primary: '#fbbf24', secondary: '#fef08a' },
  { id: 'fx-fire-aura', labelVi: 'Hào Quang Lửa', labelEn: 'Fire Aura', primary: '#f97316', secondary: '#fef08a' },
  { id: 'fx-cyber-lightning', labelVi: 'Sét Neon Cyber', labelEn: 'Cyber Bolt', primary: '#38bdf8', secondary: '#e879f9' },
  { id: 'fx-saigon-rain', labelVi: 'Mưa Đêm Neon', labelEn: 'Neon Rain', primary: '#38bdf8', secondary: '#f472b6' },
  { id: 'fx-autumn-leaves', labelVi: 'Lá Thu Vàng', labelEn: 'Autumn Leaves', primary: '#ea580c', secondary: '#facc15' },
  { id: 'fx-fireflies', labelVi: 'Đom Đóm Đêm', labelEn: 'Fireflies', primary: '#a3e635', secondary: '#fef9c3' },
];

/**
 * 109 Studio-Grade AR & Live Video Effects (95 Face-Anchored Props + 14 Live Atmosphere FX).
 * Legacy IDs (`prop-helmet`, `prop-sunglasses`, `prop-catears`, `prop-crown`, `prop-ribbon`,
 * `prop-wings`, `ar-blush-sparkle`) are preserved seamlessly and remade with studio shading.
 */
export const AR_EFFECT_CATALOG: readonly ArEffectSpec[] = [
  // ==================== 1. XE ÔM & SÀI GÒN (10) ====================
  { id: 'prop-helmet', category: 'xeom', labelVi: 'Mũ Xe Ôm 5★', labelEn: '5★ Green Helmet', style: 'helmet', variant: 'green-5star', primary: '#16a34a', secondary: '#052e16', accent: '#facc15', stickerId: 'prop-helmet' },
  { id: 'ar-xeom-helmet-gold', category: 'xeom', labelVi: 'Mũ Vàng Racing', labelEn: 'Gold Racing', style: 'helmet', variant: 'gold-racing', primary: '#facc15', secondary: '#0f172a', accent: '#ffffff' },
  { id: 'ar-xeom-helmet-cyan', category: 'xeom', labelVi: 'Mũ Điện Cyan', labelEn: 'Cyan E-Helmet', style: 'helmet', variant: 'cyan-electric', primary: '#06b6d4', secondary: '#083344', accent: '#67e8f9' },
  { id: 'ar-xeom-helmet-pink', category: 'xeom', labelVi: 'Mũ Hồng Pastel', labelEn: 'Pastel Helmet', style: 'helmet', variant: 'pink-cute', primary: '#fb7185', secondary: '#881337', accent: '#fff1f5' },
  { id: 'ar-xeom-nonla', category: 'xeom', labelVi: 'Nón Lá Việt', labelEn: 'Nón Lá Hat', style: 'nonla', variant: 'bamboo', primary: '#fde68a', secondary: '#b45309', accent: '#dc2626' },
  { id: 'ar-xeom-biker-goggles', category: 'xeom', labelVi: 'Kính Chống Bụi', labelEn: 'Biker Goggles', style: 'goggles', variant: 'iridescent', primary: '#1e293b', secondary: '#38bdf8', accent: '#f472b6' },
  { id: 'ar-xeom-khan-ran', category: 'xeom', labelVi: 'Khăn Rằn Nam Bộ', labelEn: 'Khăn Rằn Band', style: 'khanran', variant: 'classic', primary: '#18181b', secondary: '#f8fafc', accent: '#dc2626' },
  { id: 'ar-xeom-cap-5star', category: 'xeom', labelVi: 'Nón Kết 5★', labelEn: '5★ Driver Cap', style: 'cap', variant: '5star', primary: '#059669', secondary: '#064e3b', accent: '#fde047' },
  { id: 'ar-xeom-bluetooth', category: 'xeom', labelVi: 'Tai Nghe Tài Xế', labelEn: 'Rider Headset', style: 'bluetooth', variant: 'pro', primary: '#0f172a', secondary: '#38bdf8', accent: '#22c55e' },
  { id: 'ar-xeom-cafe-aura', category: 'xeom', labelVi: 'Cà Phê Sữa Đá', labelEn: 'Iced Coffee', style: 'cafe-aura', variant: 'saigon', primary: '#92400e', secondary: '#fef3c7', accent: '#38bdf8', pairedLiveFx: 'fx-gold-bokeh' },

  // ==================== 2. KÍNH THỜI TRANG (14) ====================
  { id: 'prop-sunglasses', category: 'glasses', labelVi: 'Kính Y2K Chrome', labelEn: 'Y2K Chrome', style: 'glasses', variant: 'y2k-chrome', primary: '#e2e8f0', secondary: '#0f172a', accent: '#38bdf8', stickerId: 'prop-sunglasses' },
  { id: 'ar-glass-y2k-pink', category: 'glasses', labelVi: 'Kính Y2K Hồng', labelEn: 'Y2K Rose', style: 'glasses', variant: 'y2k-pink', primary: '#f472b6', secondary: '#be123c', accent: '#fbcfe8' },
  { id: 'ar-glass-cateye-rose', category: 'glasses', labelVi: 'Kính Mắt Mèo', labelEn: 'Cat-Eye Glam', style: 'glasses', variant: 'cateye', primary: '#be123c', secondary: '#4c0519', accent: '#fda4af' },
  { id: 'ar-glass-cateye-noir', category: 'glasses', labelVi: 'Mắt Mèo Đen', labelEn: 'Noir Cat-Eye', style: 'glasses', variant: 'cateye', primary: '#18181b', secondary: '#09090b', accent: '#facc15' },
  { id: 'ar-glass-heart-red', category: 'glasses', labelVi: 'Kính Tim Đỏ', labelEn: 'Ruby Hearts', style: 'glasses', variant: 'heart', primary: '#e11d48', secondary: '#fb7185', accent: '#ffffff' },
  { id: 'ar-glass-heart-pink', category: 'glasses', labelVi: 'Kính Tim Kẹo', labelEn: 'Candy Hearts', style: 'glasses', variant: 'heart', primary: '#f472b6', secondary: '#fbcfe8', accent: '#fff1f5' },
  { id: 'ar-glass-round-gold', category: 'glasses', labelVi: 'Kính Tròn Vàng', labelEn: 'Gold Round', style: 'glasses', variant: 'round-wire', primary: '#f59e0b', secondary: '#fef3c7', accent: '#ffffff' },
  { id: 'ar-glass-round-silver', category: 'glasses', labelVi: 'Kính Tròn Bạc', labelEn: 'Silver Round', style: 'glasses', variant: 'round-wire', primary: '#cbd5e1', secondary: '#e0f2fe', accent: '#ffffff' },
  { id: 'ar-glass-aviator', category: 'glasses', labelVi: 'Kính Phi Công', labelEn: 'Gold Aviator', style: 'glasses', variant: 'aviator', primary: '#d97706', secondary: '#0f766e', accent: '#fde68a' },
  { id: 'ar-glass-pixel', category: 'glasses', labelVi: 'Kính 8-Bit Ngầu', labelEn: '8-Bit Shades', style: 'glasses', variant: 'pixel', primary: '#09090b', secondary: '#18181b', accent: '#ffffff' },
  { id: 'ar-glass-cyber-visor', category: 'glasses', labelVi: 'Cyber Laser Live', labelEn: 'Cyber Visor', style: 'glasses', variant: 'cyber-visor', primary: '#38bdf8', secondary: '#a855f7', accent: '#22d3ee', pairedLiveFx: 'fx-cyber-lightning' },
  { id: 'ar-glass-star', category: 'glasses', labelVi: 'Kính Ngôi Sao', labelEn: 'Star Shades', style: 'glasses', variant: 'star', primary: '#facc15', secondary: '#f97316', accent: '#ffffff' },
  { id: 'ar-glass-butterfly', category: 'glasses', labelVi: 'Kính Cánh Bướm', labelEn: 'Butterfly Lens', style: 'glasses', variant: 'butterfly', primary: '#c084fc', secondary: '#f472b6', accent: '#ffffff' },
  { id: 'ar-glass-retro-white', category: 'glasses', labelVi: 'Kính Trắng 90s', labelEn: '90s White Oval', style: 'glasses', variant: 'retro-white', primary: '#ffffff', secondary: '#1e293b', accent: '#e2e8f0' },

  // ==================== 3. TAI THÚ & MŨ BÔNG CUTE (14) ====================
  { id: 'prop-catears', category: 'ears', labelVi: 'Tai Mèo Hồng', labelEn: 'Pink Cat Ears', style: 'ears', variant: 'cat-pink', primary: '#fff1f5', secondary: '#fb7185', accent: '#fda4af', stickerId: 'prop-cat-ears' },
  { id: 'ar-ear-cat-black', category: 'ears', labelVi: 'Tai Mèo Đen Miu', labelEn: 'Black Kitty', style: 'ears', variant: 'cat-black', primary: '#18181b', secondary: '#f43f5e', accent: '#e2e8f0' },
  { id: 'ar-ear-cat-calico', category: 'ears', labelVi: 'Tai Mèo Tam Thể', labelEn: 'Calico Cat', style: 'ears', variant: 'cat-calico', primary: '#fef3c7', secondary: '#ea580c', accent: '#18181b' },
  { id: 'ar-ear-bunny-white', category: 'ears', labelVi: 'Tai Thỏ Đung Đưa', labelEn: 'Bouncy Bunny', style: 'ears', variant: 'bunny-tall', primary: '#ffffff', secondary: '#fda4af', accent: '#f43f5e' },
  { id: 'ar-ear-bunny-pink', category: 'ears', labelVi: 'Tai Thỏ Cụp Dâu', labelEn: 'Lop Bunny', style: 'ears', variant: 'bunny-lop', primary: '#fce7f3', secondary: '#f472b6', accent: '#ec4899' },
  { id: 'ar-ear-bear-teddy', category: 'ears', labelVi: 'Tai Gấu Teddy', labelEn: 'Teddy Bear', style: 'ears', variant: 'bear', primary: '#92400e', secondary: '#fde68a', accent: '#78350f' },
  { id: 'ar-ear-panda', category: 'ears', labelVi: 'Gấu Trúc Panda', labelEn: 'Panda Cute', style: 'ears', variant: 'panda', primary: '#18181b', secondary: '#3f3f46', accent: '#fda4af' },
  { id: 'ar-ear-fox-kitsune', category: 'ears', labelVi: 'Tai Cáo Kitsune', labelEn: 'Kitsune Fox', style: 'ears', variant: 'fox', primary: '#ffffff', secondary: '#dc2626', accent: '#facc15' },
  { id: 'ar-ear-puppy', category: 'ears', labelVi: 'Cún Con Lè Lưỡi', labelEn: 'Puppy Live', style: 'ears', variant: 'puppy', primary: '#d97706', secondary: '#fef3c7', accent: '#fb7185' },
  { id: 'ar-ear-deer', category: 'ears', labelVi: 'Sừng Hươu Rừng', labelEn: 'Forest Deer', style: 'ears', variant: 'deer', primary: '#78350f', secondary: '#d97706', accent: '#f472b6' },
  { id: 'ar-ear-koala', category: 'ears', labelVi: 'Tai Gấu Koala', labelEn: 'Fuzzy Koala', style: 'ears', variant: 'koala', primary: '#94a3b8', secondary: '#f1f5f9', accent: '#334155' },
  { id: 'ar-hood-frog', category: 'ears', labelVi: 'Mũ Ếch Xanh', labelEn: 'Froggy Hat', style: 'animal-hood', variant: 'frog', primary: '#4ade80', secondary: '#16a34a', accent: '#ffffff' },
  { id: 'ar-hood-shark', category: 'ears', labelVi: 'Mũ Cá Mập Bông', labelEn: 'Shark Hood', style: 'animal-hood', variant: 'shark', primary: '#60a5fa', secondary: '#1d4ed8', accent: '#ffffff' },
  { id: 'ar-hood-duck', category: 'ears', labelVi: 'Vịt Vàng Trên Đầu', labelEn: 'Head Duck', style: 'animal-hood', variant: 'duck', primary: '#facc15', secondary: '#f97316', accent: '#ffffff' },

  // ==================== 4. MŨ THỜI TRANG (10) ====================
  { id: 'ar-hat-beret-red', category: 'hats', labelVi: 'Beret Paris Đỏ', labelEn: 'Paris Red Beret', style: 'hat', variant: 'beret', primary: '#be123c', secondary: '#881337', accent: '#fda4af' },
  { id: 'ar-hat-beret-cream', category: 'hats', labelVi: 'Beret Kem Hàn', labelEn: 'Seoul Cream Beret', style: 'hat', variant: 'beret', primary: '#f5f0e6', secondary: '#d6cbb8', accent: '#f59e0b' },
  { id: 'ar-hat-beanie-black', category: 'hats', labelVi: 'Mũ Len Đen', labelEn: 'Black Beanie', style: 'hat', variant: 'beanie', primary: '#1e293b', secondary: '#0f172a', accent: '#e2e8f0' },
  { id: 'ar-hat-beanie-pink', category: 'hats', labelVi: 'Mũ Len Hồng Dâu', labelEn: 'Pink Beanie', style: 'hat', variant: 'beanie', primary: '#f472b6', secondary: '#db2777', accent: '#fff1f5' },
  { id: 'ar-hat-bucket-denim', category: 'hats', labelVi: 'Mũ Bucket Denim', labelEn: 'Denim Bucket', style: 'hat', variant: 'bucket', primary: '#3b82f6', secondary: '#1d4ed8', accent: '#bfdbfe' },
  { id: 'ar-hat-cowboy', category: 'hats', labelVi: 'Mũ Cao Bồi', labelEn: 'Cowboy Suede', style: 'hat', variant: 'cowboy', primary: '#b45309', secondary: '#78350f', accent: '#facc15' },
  { id: 'ar-hat-grad', category: 'hats', labelVi: 'Mũ Cử Nhân', labelEn: 'Graduation Cap', style: 'hat', variant: 'grad', primary: '#0f172a', secondary: '#1e293b', accent: '#facc15' },
  { id: 'ar-hat-birthday', category: 'hats', labelVi: 'Mũ Sinh Nhật Live', labelEn: 'Birthday Hat', style: 'hat', variant: 'birthday', primary: '#f472b6', secondary: '#38bdf8', accent: '#facc15', pairedLiveFx: 'fx-confetti' },
  { id: 'ar-hat-chef', category: 'hats', labelVi: 'Mũ Đầu Bếp 5★', labelEn: 'Master Chef', style: 'hat', variant: 'chef', primary: '#ffffff', secondary: '#e2e8f0', accent: '#94a3b8' },
  { id: 'ar-hat-wizard', category: 'hats', labelVi: 'Mũ Pháp Sư Sao', labelEn: 'Star Wizard', style: 'hat', variant: 'wizard', primary: '#312e81', secondary: '#1e1b4b', accent: '#facc15', pairedLiveFx: 'fx-stardust' },

  // ==================== 5. VƯƠNG MIỆN & BĂNG ĐÔ (10) ====================
  { id: 'prop-crown', category: 'crowns', labelVi: 'Vương Miện Vàng', labelEn: 'Royal Crown', style: 'crown', variant: 'gold', primary: '#facc15', secondary: '#b45309', accent: '#e11d48', stickerId: 'prop-crown' },
  { id: 'ar-crown-diamond', category: 'crowns', labelVi: 'Tiara Kim Cương', labelEn: 'Diamond Tiara', style: 'crown', variant: 'diamond', primary: '#e2e8f0', secondary: '#94a3b8', accent: '#38bdf8', pairedLiveFx: 'fx-stardust' },
  { id: 'ar-crown-sakura', category: 'crowns', labelVi: 'Vòng Hoa Anh Đào', labelEn: 'Sakura Crown', style: 'flower-crown', variant: 'sakura', primary: '#fda4af', secondary: '#fb7185', accent: '#4ade80', pairedLiveFx: 'fx-sakura-fall' },
  { id: 'ar-crown-daisy', category: 'crowns', labelVi: 'Vòng Cúc Họa Mi', labelEn: 'Daisy Crown', style: 'flower-crown', variant: 'daisy', primary: '#ffffff', secondary: '#facc15', accent: '#22c55e' },
  { id: 'ar-crown-rose', category: 'crowns', labelVi: 'Vòng Hoa Hồng', labelEn: 'Velvet Roses', style: 'flower-crown', variant: 'rose', primary: '#e11d48', secondary: '#881337', accent: '#15803d' },
  { id: 'ar-crown-laurel', category: 'crowns', labelVi: 'Nguyệt Quế Vàng', labelEn: 'Gold Laurel', style: 'flower-crown', variant: 'laurel', primary: '#facc15', secondary: '#ca8a04', accent: '#fef08a' },
  { id: 'prop-wings', category: 'crowns', labelVi: 'Hào Quang Thiên Thần', labelEn: 'Angel Halo', style: 'halo', variant: 'angel', primary: '#fef08a', secondary: '#f59e0b', accent: '#ffffff', stickerId: 'prop-wings' },
  { id: 'ar-crown-devil', category: 'crowns', labelVi: 'Sừng Quỷ Đỏ', labelEn: 'Devil Horns', style: 'horns', variant: 'crimson', primary: '#dc2626', secondary: '#7f1d1d', accent: '#fb7185' },
  { id: 'prop-ribbon', category: 'crowns', labelVi: 'Nơ Lụa Đỏ', labelEn: 'Silk Ribbon', style: 'headband', variant: 'ribbon-red', primary: '#e11d48', secondary: '#9f1239', accent: '#fda4af', stickerId: 'prop-ribbon' },
  { id: 'ar-crown-pearl', category: 'crowns', labelVi: 'Bờm Ngọc Trai', labelEn: 'Pearl Headband', style: 'headband', variant: 'pearl', primary: '#fffbeb', secondary: '#e2e8f0', accent: '#f59e0b' },

  // ==================== 6. MAKEUP & K-IDOL FACE (12) ====================
  { id: 'ar-blush-sparkle', category: 'makeup', labelVi: 'Má Hồng & Sao', labelEn: 'Idol Blush', style: 'makeup', variant: 'peach-sparkle', primary: '#fb7185', secondary: '#fff1f5', accent: '#ffffff' },
  { id: 'ar-mk-igari', category: 'makeup', labelVi: 'Má Say Rượu Hàn', labelEn: 'Igari Blush', style: 'makeup', variant: 'igari', primary: '#f43f5e', secondary: '#fda4af', accent: '#fff1f5' },
  { id: 'ar-mk-freckles', category: 'makeup', labelVi: 'Tàn Nhang Nắng', labelEn: 'Sun Freckles', style: 'makeup', variant: 'freckles', primary: '#b45309', secondary: '#fb923c', accent: '#fde68a' },
  { id: 'ar-mk-euphoria', category: 'makeup', labelVi: 'Đá Mắt Euphoria', labelEn: 'Crystal Gems', style: 'makeup', variant: 'euphoria-gems', primary: '#e0f2fe', secondary: '#c084fc', accent: '#ffffff' },
  { id: 'ar-mk-heart-cheek', category: 'makeup', labelVi: 'Tim Dưới Mắt', labelEn: 'Cheek Hearts', style: 'makeup', variant: 'heart-cheeks', primary: '#e11d48', secondary: '#fda4af', accent: '#ffffff' },
  { id: 'ar-mk-butterfly', category: 'makeup', labelVi: 'Bướm Trên Má', labelEn: 'Cheek Butterfly', style: 'makeup', variant: 'butterfly-cheek', primary: '#38bdf8', secondary: '#a855f7', accent: '#ffffff' },
  { id: 'ar-mk-cat-face', category: 'makeup', labelVi: 'Râu Mèo Cute', labelEn: 'Kitty Whiskers', style: 'makeup', variant: 'cat-whiskers', primary: '#fb7185', secondary: '#18181b', accent: '#fda4af' },
  { id: 'ar-mk-bandage', category: 'makeup', labelVi: 'Băng Mũi Anime', labelEn: 'Nose Bandage', style: 'makeup', variant: 'bandage', primary: '#fed7aa', secondary: '#fb7185', accent: '#ffffff' },
  { id: 'ar-mk-glitter-tear', category: 'makeup', labelVi: 'Nước Mắt Nhũ', labelEn: 'Glitter Tears', style: 'makeup', variant: 'glitter-tears', primary: '#38bdf8', secondary: '#f472b6', accent: '#ffffff' },
  { id: 'ar-mk-strawberry', category: 'makeup', labelVi: 'Má Dâu Tây', labelEn: 'Strawberry Cheek', style: 'makeup', variant: 'strawberry', primary: '#f43f5e', secondary: '#22c55e', accent: '#fef08a' },
  { id: 'ar-mk-cloud', category: 'makeup', labelVi: 'Mây Hồng & Trăng', labelEn: 'Dream Clouds', style: 'makeup', variant: 'clouds', primary: '#ffffff', secondary: '#f472b6', accent: '#facc15' },
  { id: 'ar-mk-cyber', category: 'makeup', labelVi: 'Vẽ Mặt Cyber', labelEn: 'Cyber Neon Face', style: 'makeup', variant: 'cyber-lines', primary: '#22d3ee', secondary: '#e879f9', accent: '#ffffff' },

  // ==================== 7. ANIME & BIỂU CẢM (10) ====================
  { id: 'ar-ani-star-eyes', category: 'anime', labelVi: 'Mắt Sao Lấp Lánh', labelEn: 'Starry Eyes', style: 'anime-eyes', variant: 'stars', primary: '#facc15', secondary: '#ffffff', accent: '#38bdf8' },
  { id: 'ar-ani-heart-eyes', category: 'anime', labelVi: 'Mắt Trái Tim', labelEn: 'Heart Eyes', style: 'anime-eyes', variant: 'hearts', primary: '#f43f5e', secondary: '#fda4af', accent: '#ffffff' },
  { id: 'ar-ani-fire-eyes', category: 'anime', labelVi: 'Mắt Lửa Cháy', labelEn: 'Blazing Eyes', style: 'anime-eyes', variant: 'fire', primary: '#f97316', secondary: '#facc15', accent: '#ef4444' },
  { id: 'ar-ani-blush-hatch', category: 'anime', labelVi: 'Ngại Ngùng Anime', labelEn: 'Shy Blush', style: 'anime-mood', variant: 'blush-lines', primary: '#fb7185', secondary: '#f43f5e', accent: '#fff1f5' },
  { id: 'ar-ani-sweat', category: 'anime', labelVi: 'Giọt Mồ Hôi', labelEn: 'Sweatdrop', style: 'anime-mood', variant: 'sweat', primary: '#38bdf8', secondary: '#0284c7', accent: '#ffffff' },
  { id: 'ar-ani-anger', category: 'anime', labelVi: 'Gân Cáu Cute', labelEn: 'Cute Anger', style: 'anime-mood', variant: 'anger', primary: '#ef4444', secondary: '#b91c1c', accent: '#ffffff' },
  { id: 'ar-ani-raincloud', category: 'anime', labelVi: 'Mây Mưa Trên Đầu', labelEn: 'Mood Cloud', style: 'anime-mood', variant: 'raincloud', primary: '#64748b', secondary: '#38bdf8', accent: '#cbd5e1' },
  { id: 'ar-ani-lightbulb', category: 'anime', labelVi: 'Nảy Ý Tưởng 💡', labelEn: 'Idea Bulb', style: 'anime-mood', variant: 'lightbulb', primary: '#facc15', secondary: '#fef08a', accent: '#ffffff' },
  { id: 'ar-ani-music', category: 'anime', labelVi: 'Nốt Nhạc Chill', labelEn: 'Chill Music', style: 'anime-mood', variant: 'music', primary: '#a855f7', secondary: '#ec4899', accent: '#38bdf8' },
  { id: 'ar-ani-sleepy', category: 'anime', labelVi: 'Buồn Ngủ Zzz', labelEn: 'Sleepy Zzz', style: 'anime-mood', variant: 'sleepy', primary: '#818cf8', secondary: '#c7d2fe', accent: '#ffffff' },

  // ==================== 8. LỄ HỘI & SỰ KIỆN (9) ====================
  { id: 'ar-fest-tet', category: 'festive', labelVi: 'Tết Mai Vàng', labelEn: 'Tết Blossom', style: 'festive', variant: 'tet-mai', primary: '#facc15', secondary: '#dc2626', accent: '#fef08a', pairedLiveFx: 'fx-gold-bokeh' },
  { id: 'ar-fest-santa', category: 'festive', labelVi: 'Mũ Noel & Tuyết', labelEn: 'Santa Hat', style: 'festive', variant: 'santa', primary: '#dc2626', secondary: '#ffffff', accent: '#fef2f2', pairedLiveFx: 'fx-snowfall' },
  { id: 'ar-fest-reindeer', category: 'festive', labelVi: 'Tuần Lộc Mũi Đỏ', labelEn: 'Rudolph Deer', style: 'festive', variant: 'reindeer', primary: '#92400e', secondary: '#ef4444', accent: '#facc15' },
  { id: 'ar-fest-witch', category: 'festive', labelVi: 'Mũ Phù Thủy', labelEn: 'Witch Hat', style: 'festive', variant: 'witch', primary: '#581c87', secondary: '#1e1b4b', accent: '#f97316' },
  { id: 'ar-fest-vampire', category: 'festive', labelVi: 'Ma Cà Rồng Ngầu', labelEn: 'Cool Vampire', style: 'festive', variant: 'vampire', primary: '#dc2626', secondary: '#ffffff', accent: '#18181b' },
  { id: 'ar-fest-midautumn', category: 'festive', labelVi: 'Đèn Lồng Trung Thu', labelEn: 'Lantern Moon', style: 'festive', variant: 'lantern', primary: '#ef4444', secondary: '#facc15', accent: '#fef08a' },
  { id: 'ar-fest-newyear', category: 'festive', labelVi: 'Kính Chúc Tết', labelEn: '2026 Glasses', style: 'festive', variant: 'newyear', primary: '#facc15', secondary: '#e11d48', accent: '#ffffff', pairedLiveFx: 'fx-confetti' },
  { id: 'ar-fest-valentine', category: 'festive', labelVi: 'Cupid Valentine', labelEn: 'Cupid Heart', style: 'festive', variant: 'valentine', primary: '#f43f5e', secondary: '#fda4af', accent: '#ffffff', pairedLiveFx: 'fx-hearts-float' },
  { id: 'ar-fest-party', category: 'festive', labelVi: 'Tiệc Tùng Neon', labelEn: 'Neon Party', style: 'festive', variant: 'party', primary: '#ec4899', secondary: '#38bdf8', accent: '#facc15', pairedLiveFx: 'fx-confetti' },

  // ==================== 9. CHẤM CÔNG & VĂN PHÒNG (6) ====================
  { id: 'ar-chk-battery', category: 'checkin', labelVi: 'Pin Xã Hội Live', labelEn: 'Social Battery', style: 'checkin-hud', variant: 'battery', primary: '#22c55e', secondary: '#0f172a', accent: '#facc15' },
  { id: 'ar-chk-deadline', category: 'checkin', labelVi: 'Đang Chạy Deadline', labelEn: 'Deadline Mode', style: 'checkin-hud', variant: 'deadline', primary: '#ef4444', secondary: '#18181b', accent: '#facc15' },
  { id: 'ar-chk-tanca', category: 'checkin', labelVi: 'Tan Ca Rồi!', labelEn: 'Clocked Out!', style: 'checkin-hud', variant: 'tanca', primary: '#10b981', secondary: '#064e3b', accent: '#fef08a', pairedLiveFx: 'fx-confetti' },
  { id: 'ar-chk-ot', category: 'checkin', labelVi: 'Tăng Ca Đêm OT', labelEn: 'Overtime OT', style: 'checkin-hud', variant: 'ot', primary: '#6366f1', secondary: '#1e1b4b', accent: '#facc15' },
  { id: 'ar-chk-boss', category: 'checkin', labelVi: 'Sếp Hôm Nay 5★', labelEn: 'Today’s Boss', style: 'checkin-hud', variant: 'boss', primary: '#f59e0b', secondary: '#0f172a', accent: '#ffffff' },
  { id: 'ar-chk-vip', category: 'checkin', labelVi: 'Nhân Viên Xuất Sắc', labelEn: 'Top Employee', style: 'checkin-hud', variant: 'employee', primary: '#2563eb', secondary: '#1e3a8a', accent: '#facc15' },

  // ==================== 10. HIỆU ỨNG LIVE ĐỘNG (14) ====================
  { id: 'fx-sakura-fall', category: 'livefx', labelVi: 'Anh Đào Rơi', labelEn: 'Sakura Fall', style: 'livefx', variant: 'fx-sakura-fall', primary: '#fb7185', secondary: '#fff1f5', accent: '#fda4af', pairedLiveFx: 'fx-sakura-fall', isLiveFxOnly: true },
  { id: 'fx-hearts-float', category: 'livefx', labelVi: 'Mưa Tim Bay', labelEn: 'Float Hearts', style: 'livefx', variant: 'fx-hearts-float', primary: '#f43f5e', secondary: '#fda4af', accent: '#ffffff', pairedLiveFx: 'fx-hearts-float', isLiveFxOnly: true },
  { id: 'fx-stardust', category: 'livefx', labelVi: 'Bụi Sao Lấp Lánh', labelEn: 'Stardust', style: 'livefx', variant: 'fx-stardust', primary: '#facc15', secondary: '#ffffff', accent: '#fbcfe8', pairedLiveFx: 'fx-stardust', isLiveFxOnly: true },
  { id: 'fx-snowfall', category: 'livefx', labelVi: 'Tuyết Rơi', labelEn: 'Snowfall', style: 'livefx', variant: 'fx-snowfall', primary: '#bae6fd', secondary: '#ffffff', accent: '#38bdf8', pairedLiveFx: 'fx-snowfall', isLiveFxOnly: true },
  { id: 'fx-bubbles', category: 'livefx', labelVi: 'Bong Bóng Bay', labelEn: 'Soap Bubbles', style: 'livefx', variant: 'fx-bubbles', primary: '#38bdf8', secondary: '#f472b6', accent: '#ffffff', pairedLiveFx: 'fx-bubbles', isLiveFxOnly: true },
  { id: 'fx-butterflies', category: 'livefx', labelVi: 'Đàn Bướm Bay', labelEn: 'Butterflies', style: 'livefx', variant: 'fx-butterflies', primary: '#ec4899', secondary: '#38bdf8', accent: '#facc15', pairedLiveFx: 'fx-butterflies', isLiveFxOnly: true },
  { id: 'fx-confetti', category: 'livefx', labelVi: 'Pháo Giấy', labelEn: 'Confetti', style: 'livefx', variant: 'fx-confetti', primary: '#f43f5e', secondary: '#facc15', accent: '#38bdf8', pairedLiveFx: 'fx-confetti', isLiveFxOnly: true },
  { id: 'fx-rainbow-prism', category: 'livefx', labelVi: 'Cầu Vồng Prism', labelEn: 'Rainbow Prism', style: 'livefx', variant: 'fx-rainbow-prism', primary: '#fb7185', secondary: '#38bdf8', accent: '#facc15', pairedLiveFx: 'fx-rainbow-prism', isLiveFxOnly: true },
  { id: 'fx-gold-bokeh', category: 'livefx', labelVi: 'Bokeh Vàng Đêm', labelEn: 'Gold Bokeh', style: 'livefx', variant: 'fx-gold-bokeh', primary: '#fbbf24', secondary: '#fef08a', accent: '#ffffff', pairedLiveFx: 'fx-gold-bokeh', isLiveFxOnly: true },
  { id: 'fx-fire-aura', category: 'livefx', labelVi: 'Hào Quang Lửa', labelEn: 'Fire Aura', style: 'livefx', variant: 'fx-fire-aura', primary: '#f97316', secondary: '#fef08a', accent: '#ef4444', pairedLiveFx: 'fx-fire-aura', isLiveFxOnly: true },
  { id: 'fx-cyber-lightning', category: 'livefx', labelVi: 'Sét Neon Cyber', labelEn: 'Cyber Bolt', style: 'livefx', variant: 'fx-cyber-lightning', primary: '#38bdf8', secondary: '#e879f9', accent: '#ffffff', pairedLiveFx: 'fx-cyber-lightning', isLiveFxOnly: true },
  { id: 'fx-saigon-rain', category: 'livefx', labelVi: 'Mưa Đêm Neon', labelEn: 'Neon Rain', style: 'livefx', variant: 'fx-saigon-rain', primary: '#38bdf8', secondary: '#f472b6', accent: '#ffffff', pairedLiveFx: 'fx-saigon-rain', isLiveFxOnly: true },
  { id: 'fx-autumn-leaves', category: 'livefx', labelVi: 'Lá Thu Vàng', labelEn: 'Autumn Leaves', style: 'livefx', variant: 'fx-autumn-leaves', primary: '#ea580c', secondary: '#facc15', accent: '#dc2626', pairedLiveFx: 'fx-autumn-leaves', isLiveFxOnly: true },
  { id: 'fx-fireflies', category: 'livefx', labelVi: 'Đom Đóm Đêm', labelEn: 'Fireflies', style: 'livefx', variant: 'fx-fireflies', primary: '#a3e635', secondary: '#fef9c3', accent: '#22c55e', pairedLiveFx: 'fx-fireflies', isLiveFxOnly: true },
];

export const AR_EFFECT_BY_ID: Readonly<Record<string, ArEffectSpec>> = Object.fromEntries(
  AR_EFFECT_CATALOG.map((item) => [item.id, item]),
);
