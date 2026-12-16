export const GENERATED_ASSETS = {
  heroMorning: '/src/assets/images/hero_medicare_morning_1797404117025.jpg',
  medVitaminSoftgel: '/src/assets/images/med_vitamin_softgel_1797404120134.jpg',
  medWhiteTablets: '/src/assets/images/med_white_tablets_1797404116708.jpg',
  caregiverFamily: '/src/assets/images/caregiver_family_scene_1797404120477.jpg',
  avatarDemoUser: '/src/assets/images/avatar_demo_user_1797404120166.jpg',
} as const;

export const SUPPORT_CONFIG = {
  email: import.meta.env.VITE_SUPPORT_EMAIL || 'support@medicare-health.example',
  phone: import.meta.env.VITE_SUPPORT_PHONE || 'Available via in-app support portal',
  hours: 'Mon–Sat, 9:00 AM – 6:00 PM (Configured Support Channel)',
};
