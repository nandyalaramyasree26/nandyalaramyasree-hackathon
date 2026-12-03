export type LanguageCode =
  | 'en'
  | 'te'
  | 'kn'
  | 'ta'
  | 'hi'
  | 'ml'
  | 'mr'
  | 'bn'
  | 'gu'
  | 'pa'
  | 'or';

export interface LanguageOption {
  code: LanguageCode;
  nativeLabel: string;
  englishName: string;
  speechLocale: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeLabel: 'English', englishName: 'English', speechLocale: 'en-IN' },
  { code: 'te', nativeLabel: 'తెలుగు', englishName: 'Telugu', speechLocale: 'te-IN' },
  { code: 'kn', nativeLabel: 'ಕನ್ನಡ', englishName: 'Kannada', speechLocale: 'kn-IN' },
  { code: 'ta', nativeLabel: 'தமிழ்', englishName: 'Tamil', speechLocale: 'ta-IN' },
  { code: 'hi', nativeLabel: 'हिन्दी', englishName: 'Hindi', speechLocale: 'hi-IN' },
  { code: 'ml', nativeLabel: 'മലയാളം', englishName: 'Malayalam', speechLocale: 'ml-IN' },
  { code: 'mr', nativeLabel: 'मराठी', englishName: 'Marathi', speechLocale: 'mr-IN' },
  { code: 'bn', nativeLabel: 'বাংলা', englishName: 'Bengali', speechLocale: 'bn-IN' },
  { code: 'gu', nativeLabel: 'ગુજરાતી', englishName: 'Gujarati', speechLocale: 'gu-IN' },
  { code: 'pa', nativeLabel: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', speechLocale: 'pa-IN' },
  { code: 'or', nativeLabel: 'ଓଡ଼ିଆ', englishName: 'Odia', speechLocale: 'or-IN' },
];

export type TranslationKey =
  | 'brandName'
  | 'navMarket'
  | 'navTrack'
  | 'navPrices'
  | 'navDonations'
  | 'navDashboard'
  | 'signIn'
  | 'signOut'
  | 'heroTitle'
  | 'heroSubtitle'
  | 'browseHarvest'
  | 'sellAsFarmer'
  | 'searchPlaceholder'
  | 'speakSearch'
  | 'voiceAssistant'
  | 'voiceHint'
  | 'nearbyMap'
  | 'scanQr'
  | 'cart'
  | 'allCategories'
  | 'vegetables'
  | 'fruits'
  | 'grains'
  | 'pulses'
  | 'spices'
  | 'inStockOnly'
  | 'addToCart'
  | 'outOfStock'
  | 'verifiedFarmer'
  | 'trackTitle'
  | 'trackSubtitle'
  | 'enterOrderNumber'
  | 'trackButton'
  | 'stagePlaced'
  | 'stageAccepted'
  | 'stagePreparing'
  | 'stageReady'
  | 'stageOut'
  | 'stageDelivered'
  | 'pricesTitle'
  | 'pricesSubtitle'
  | 'donationsTitle'
  | 'donationsSubtitle'
  | 'requestPickup'
  | 'farmerDashboard'
  | 'buyerDashboard'
  | 'adminDashboard'
  | 'addProduct'
  | 'speakToAddProduct'
  | 'weatherAlerts'
  | 'demandForecast'
  | 'placeOrder'
  | 'cancelOrder'
  | 'acceptOrder'
  | 'rejectOrder'
  | 'leaveReview';

type Dictionary = Record<TranslationKey, string>;

const EN: Dictionary = {
  brandName: 'KisanDirect',
  navMarket: 'Marketplace',
  navTrack: 'Track Order',
  navPrices: 'Market Prices',
  navDonations: 'Food Donation',
  navDashboard: 'Dashboard',
  signIn: 'Sign In',
  signOut: 'Sign Out',
  heroTitle: 'Fresh harvests, direct from verified farms.',
  heroSubtitle: 'Zero middlemen. Fair prices for smallholder farmers, fresh traceable produce for every kitchen.',
  browseHarvest: 'Browse Harvest',
  sellAsFarmer: 'Farmer Portal',
  searchPlaceholder: 'Search tomatoes, rice, mango, or farm...',
  speakSearch: 'Speak to Search',
  voiceAssistant: 'Voice Assistant',
  voiceHint: 'Tap the microphone and speak in your language to search or add a product.',
  nearbyMap: 'Nearby Farms Map',
  scanQr: 'Scan QR',
  cart: 'Cart',
  allCategories: 'All',
  vegetables: 'Vegetables',
  fruits: 'Fruits',
  grains: 'Grains',
  pulses: 'Pulses',
  spices: 'Spices',
  inStockOnly: 'In stock only',
  addToCart: 'Add to Cart',
  outOfStock: 'Out of Stock',
  verifiedFarmer: 'Verified Farmer',
  trackTitle: 'Order Tracking',
  trackSubtitle: 'Follow your farm order cleanly from harvest confirmation to doorstep delivery.',
  enterOrderNumber: 'Enter order number (e.g. ORD-2026-1041)',
  trackButton: 'Track',
  stagePlaced: 'Order Placed',
  stageAccepted: 'Order Accepted',
  stagePreparing: 'Preparing Order',
  stageReady: 'Ready for Delivery',
  stageOut: 'Out for Delivery',
  stageDelivered: 'Delivered',
  pricesTitle: 'Agricultural Market Prices',
  pricesSubtitle: 'Compare regional mandi rates side by side with latest verified timestamps.',
  donationsTitle: 'Surplus Food Donation',
  donationsSubtitle: 'Connecting unsold fresh farm produce directly with NGOs and community food banks.',
  requestPickup: 'Request Pickup',
  farmerDashboard: 'Farmer Dashboard',
  buyerDashboard: 'Buyer Dashboard',
  adminDashboard: 'Admin Console',
  addProduct: 'Add Product',
  speakToAddProduct: 'Speak Product Details',
  weatherAlerts: 'Farm Weather Alerts',
  demandForecast: 'AI Crop Demand Prediction',
  placeOrder: 'Place Direct Order',
  cancelOrder: 'Cancel Order',
  acceptOrder: 'Accept Order',
  rejectOrder: 'Reject',
  leaveReview: 'Rate & Review',
};

const TRANSLATIONS: Record<LanguageCode, Partial<Dictionary>> = {
  en: EN,
  te: {
    brandName: 'కిసాన్ డైరెక్ట్',
    navMarket: 'మార్కెట్',
    navTrack: 'ఆర్డర్ ట్రాక్',
    navPrices: 'మార్కెట్ ధరలు',
    navDonations: 'ఆహార దానం',
    navDashboard: 'డాష్‌బోర్డ్',
    signIn: 'లాగిన్',
    signOut: 'లాగౌట్',
    heroTitle: 'రైతుల నుండి నేరుగా తాజా పంటలు.',
    heroSubtitle: 'మధ్యవర్తులు లేరు. రైతులకు న్యాయమైన ధర, వినియోగదారులకు తాజా వ్యవసాయ ఉత్పత్తులు.',
    browseHarvest: 'ఉత్పత్తులు చూడండి',
    sellAsFarmer: 'రైతు పోర్టల్',
    searchPlaceholder: 'టమాటా, బియ్యం, మామిడి లేదా రైతు పేరు వెతకండి...',
    speakSearch: 'మాట్లాడి వెతకండి',
    voiceAssistant: 'వాయిస్ సహాయకుడు',
    voiceHint: 'టైప్ చేయకుండా మీ భాషలో మాట్లాడి ఉత్పత్తులు వెతకండి లేదా జోడించండి.',
    nearbyMap: 'సమీప రైతుల మ్యాప్',
    scanQr: 'QR స్కాన్',
    cart: 'కార్ట్',
    allCategories: 'అన్నీ',
    vegetables: 'కూరగాయలు',
    fruits: 'పండ్లు',
    grains: 'ధాన్యాలు',
    pulses: 'పప్పులు',
    spices: 'సుగంధ ద్రవ్యాలు',
    inStockOnly: 'స్టాక్ ఉన్నవి మాత్రమే',
    addToCart: 'కార్ట్‌లో వేయండి',
    outOfStock: 'స్టాక్ అయిపోయింది',
    verifiedFarmer: 'ధృవీకరించబడిన రైతు',
    trackTitle: 'ఆర్డర్ ట్రాకింగ్',
    trackSubtitle: 'మీ ఆర్డర్ స్థితిని పంట నిర్ధారణ నుండి డెలివరీ వరకు సులభంగా చూడండి.',
    enterOrderNumber: 'ఆర్డర్ నంబర్ నమోదు చేయండి',
    trackButton: 'ట్రాక్ చేయండి',
    stagePlaced: 'ఆర్డర్ నమోదైంది',
    stageAccepted: 'ఆర్డర్ అంగీకరించబడింది',
    stagePreparing: 'ప్యాకింగ్ జరుగుతోంది',
    stageReady: 'డెలివరీకి సిద్ధంగా ఉంది',
    stageOut: 'డెలివరీకి బయలుదేరింది',
    stageDelivered: 'డెలివరీ పూర్తయింది',
    pricesTitle: 'వ్యవసాయ మార్కెట్ ధరలు',
    pricesSubtitle: 'వివిధ మార్కెట్లలోని తాజా పంట ధరలను పోల్చి చూడండి.',
    donationsTitle: 'మిగులు ఆహార దానం',
    donationsSubtitle: 'మిగిలిన తాజా పంటలను ఎన్జీవోలు మరియు ఆహార బ్యాంకులకు అందించండి.',
    requestPickup: 'పికప్ అభ్యర్థించండి',
    farmerDashboard: 'రైతు డాష్‌బోర్డ్',
    buyerDashboard: 'కొనుగోలుదారు డాష్‌బోర్డ్',
    adminDashboard: 'అడ్మిన్ ప్యానెల్',
    addProduct: 'ఉత్పత్తి జోడించండి',
    speakToAddProduct: 'మాట్లాడి ఉత్పత్తి జోడించండి',
    weatherAlerts: 'వాతావరణ హెచ్చరికలు',
    demandForecast: 'AI పంట డిమాండ్ అంచనా',
    placeOrder: 'ఆర్డర్ చేయండి',
    cancelOrder: 'ఆర్డర్ రద్దు చేయండి',
    acceptOrder: 'అంగీకరించండి',
    rejectOrder: 'తిరస్కరించండి',
    leaveReview: 'రేటింగ్ ఇవ్వండి',
  },
  kn: {
    brandName: 'ಕಿಸಾನ್ ಡೈರೆಕ್ಟ್',
    navMarket: 'ಮಾರುಕಟ್ಟೆ',
    navTrack: 'ಆರ್ಡರ್ ಟ್ರ್ಯಾಕ್',
    navPrices: 'ಮಾರುಕಟ್ಟೆ ಬೆಲೆಗಳು',
    navDonations: 'ಆಹಾರ ದಾನ',
    navDashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    signIn: 'ಲಾಗಿನ್',
    signOut: 'ಲಾಗ್ ಔಟ್',
    heroTitle: 'ರೈತರಿಂದ ನೇರವಾಗಿ ತಾಜಾ ಬೆಳೆಗಳು.',
    heroSubtitle: 'ಮಧ್ಯವರ್ತಿಗಳಿಲ್ಲದೆ ರೈತರಿಗೆ ನ್ಯಾಯಯುತ ಬೆಲೆ ಮತ್ತು ಗ್ರಾಹಕರಿಗೆ ತಾಜಾ ಉತ್ಪನ್ನಗಳು.',
    browseHarvest: 'ಉತ್ಪನ್ನಗಳನ್ನು ನೋಡಿ',
    sellAsFarmer: 'ರೈತ ಪೋರ್ಟಲ್',
    searchPlaceholder: 'ಟೊಮೆಟೊ, ಅಕ್ಕಿ, ಮಾವು ಹುಡುಕಿ...',
    speakSearch: 'ಮಾತನಾಡಿ ಹುಡುಕಿ',
    voiceAssistant: 'ಧ್ವನಿ ಸಹಾಯಕ',
    voiceHint: 'ಟೈಪ್ ಮಾಡದೆ ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಿ ಉತ್ಪನ್ನಗಳನ್ನು ಹುಡುಕಿ ಅಥವಾ ಸೇರಿಸಿ.',
    nearbyMap: 'ಹತ್ತಿರದ ರೈತರ ನಕ್ಷೆ',
    scanQr: 'QR ಸ್ಕ್ಯಾನ್',
    cart: 'ಕಾರ್ಟ್',
    allCategories: 'ಎಲ್ಲಾ',
    vegetables: 'ತರಕಾರಿಗಳು',
    fruits: 'ಹಣ್ಣುಗಳು',
    grains: 'ಧಾನ್ಯಗಳು',
    pulses: 'ಬೇಳೆಕಾಳುಗಳು',
    spices: 'ಮಸಾಲೆಗಳು',
    inStockOnly: 'ಲಭ್ಯವಿರುವವು ಮಾತ್ರ',
    addToCart: 'ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ',
    outOfStock: 'ಸ್ಟಾಕ್ ಇಲ್ಲ',
    verifiedFarmer: 'ಪರಿಶೀಲಿಸಿದ ರೈತ',
    trackTitle: 'ಆರ್ಡರ್ ಟ್ರ್ಯಾಕಿಂಗ್',
    trackSubtitle: 'ನಿಮ್ಮ ಆರ್ಡರ್ ಪ್ರಗತಿಯನ್ನು ಹಂತ ಹಂತವಾಗಿ ಪರಿಶೀಲಿಸಿ.',
    stagePlaced: 'ಆರ್ಡರ್ ಮಾಡಲಾಗಿದೆ',
    stageAccepted: 'ಆರ್ಡರ್ ಸ್ವೀಕರಿಸಲಾಗಿದೆ',
    stagePreparing: 'ಆರ್ಡರ್ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ',
    stageReady: 'ವಿತರಣೆಗೆ ಸಿದ್ಧ',
    stageOut: 'ವಿತರಣೆಗೆ ಹೊರಟಿದೆ',
    stageDelivered: 'ತಲುಪಿಸಲಾಗಿದೆ',
    pricesTitle: 'ಕೃಷಿ ಮಾರುಕಟ್ಟೆ ಬೆಲೆಗಳು',
    donationsTitle: 'ಹೆಚ್ಚುವರಿ ಆಹಾರ ದಾನ',
    addProduct: 'ಉತ್ಪನ್ನ ಸೇರಿಸಿ',
    speakToAddProduct: 'ಮಾತನಾಡಿ ಉತ್ಪನ್ನ ಸೇರಿಸಿ',
  },
  ta: {
    brandName: 'கிசான் டைரக்ட்',
    navMarket: 'சந்தை',
    navTrack: 'ஆர்டர் நிலை',
    navPrices: 'சந்தை விலைகள்',
    navDonations: 'உணவு தானம்',
    navDashboard: 'டாஷ்போர்டு',
    signIn: 'உள்நுழைக',
    signOut: 'வெளியேறு',
    heroTitle: 'விவசாயிகளிடமிருந்து நேரடியாக புதிய விளைபொருட்கள்.',
    heroSubtitle: 'இடைத்தரகர்கள் இன்றி விவசாயிகளுக்கு நியாயமான விலை மற்றும் புதிய பொருட்கள்.',
    browseHarvest: 'பொருட்களை பார்க்க',
    sellAsFarmer: 'விவசாயி பகுதி',
    searchPlaceholder: 'தக்காளி, அரிசி, மாம்பழம் தேடுங்கள்...',
    speakSearch: 'பேசி தேடுங்கள்',
    voiceAssistant: 'குரல் உதவியாளர்',
    voiceHint: 'தட்டச்சு செய்யாமல் உங்கள் மொழியில் பேசி பொருட்களை தேடவும் அல்லது சேர்க்கவும்.',
    nearbyMap: 'அருகிலுள்ள பண்ணைகள்',
    scanQr: 'QR ஸ்கேன்',
    cart: 'கூடை',
    allCategories: 'அனைத்தும்',
    vegetables: 'காய்கறிகள்',
    fruits: 'பழங்கள்',
    grains: 'தானியங்கள்',
    pulses: 'பருப்பு வகைகள்',
    spices: 'மசாலா',
    addToCart: 'கூடையில் சேர்க்க',
    outOfStock: 'கையிருப்பு இல்லை',
    verifiedFarmer: 'சரிபார்க்கப்பட்ட விவசாயி',
    trackTitle: 'ஆர்டர் கண்காணிப்பு',
    stagePlaced: 'ஆர்டர் செய்யப்பட்டது',
    stageAccepted: 'ஆர்டர் ஏற்கப்பட்டது',
    stagePreparing: 'தயாராகிறது',
    stageReady: 'விநியோகத்திற்கு தயார்',
    stageOut: 'வழியில் உள்ளது',
    stageDelivered: 'வழங்கப்பட்டது',
    pricesTitle: 'வேளாண் சந்தை விலைகள்',
    donationsTitle: 'உபரி உணவு தானம்',
    addProduct: 'பொருள் சேர்க்க',
    speakToAddProduct: 'பேசி பொருள் சேர்க்க',
  },
  hi: {
    brandName: 'किसान डायरेक्ट',
    navMarket: 'बाज़ार',
    navTrack: 'ऑर्डर ट्रैक',
    navPrices: 'मंडी भाव',
    navDonations: 'अन्न दान',
    navDashboard: 'डैशबोर्ड',
    signIn: 'लॉग इन',
    signOut: 'लॉग आउट',
    heroTitle: 'किसानों से सीधे ताज़ा उपज।',
    heroSubtitle: 'बिना बिचौलियों के छोटे किसानों को सही दाम और ग्राहकों को ताज़ा उत्पाद।',
    browseHarvest: 'उत्पाद देखें',
    sellAsFarmer: 'किसान पोर्टल',
    searchPlaceholder: 'टमाटर, चावल, आम या किसान खोजें...',
    speakSearch: 'बोलकर खोजें',
    voiceAssistant: 'वॉइस सहायक',
    voiceHint: 'बिना टाइप किए अपनी भाषा में बोलकर उत्पाद खोजें या जोड़ें।',
    nearbyMap: 'नज़दीकी किसान मानचित्र',
    scanQr: 'QR स्कैन',
    cart: 'कार्ट',
    allCategories: 'सभी',
    vegetables: 'सब्ज़ियाँ',
    fruits: 'फल',
    grains: 'अनाज',
    pulses: 'दालें',
    spices: 'मसाले',
    inStockOnly: 'केवल उपलब्ध',
    addToCart: 'कार्ट में जोड़ें',
    outOfStock: 'स्टॉक समाप्त',
    verifiedFarmer: 'सत्यापित किसान',
    trackTitle: 'ऑर्डर ट्रैकिंग',
    trackSubtitle: 'फसल की पुष्टि से डिलीवरी तक अपना ऑर्डर आसानी से ट्रैक करें।',
    stagePlaced: 'ऑर्डर किया गया',
    stageAccepted: 'ऑर्डर स्वीकार',
    stagePreparing: 'पैक हो रहा है',
    stageReady: 'डिलीवरी के लिए तैयार',
    stageOut: 'रास्ते में है',
    stageDelivered: 'डिलीवर हुआ',
    pricesTitle: 'कृषि मंडी भाव',
    donationsTitle: 'अधिशेष अन्न दान',
    addProduct: 'उत्पाद जोड़ें',
    speakToAddProduct: 'बोलकर उत्पाद जोड़ें',
    weatherAlerts: 'मौसम अलर्ट',
    demandForecast: 'AI मांग अनुमान',
  },
  ml: {
    brandName: 'കിസാൻ ഡയറക്റ്റ്',
    navMarket: 'വിപണി',
    navTrack: 'ഓർഡർ ട്രാക്ക്',
    navPrices: 'വിപണി വില',
    navDonations: 'ഭക്ഷ്യദാനം',
    navDashboard: 'ഡാഷ്ബോർഡ്',
    signIn: 'ലോഗിൻ',
    heroTitle: 'കർഷകരിൽ നിന്ന് നേരിട്ട് ശുദ്ധമായ വിളകൾ.',
    speakSearch: 'സംസാരിച്ച് തിരയുക',
    voiceAssistant: 'വോയ്സ് അസിസ്റ്റന്റ്',
    addToCart: 'കാർട്ടിൽ ചേർക്കുക',
    trackTitle: 'ഓർഡർ ട്രാക്കിംഗ്',
    donationsTitle: 'മിച്ചഭക്ഷണ ദാനം',
  },
  mr: {
    brandName: 'किसान डायरेक्ट',
    navMarket: 'बाजारपेठ',
    navTrack: 'ऑर्डर ट्रॅक',
    navPrices: 'बाजारभाव',
    navDonations: 'अन्नदान',
    navDashboard: 'डॅशबोर्ड',
    signIn: 'लॉगिन',
    heroTitle: 'शेतकऱ्यांकडून थेट ताजी शेती उत्पादने.',
    speakSearch: 'बोलून शोधा',
    voiceAssistant: 'व्हॉइस सहाय्यक',
    addToCart: 'कार्टमध्ये जोडा',
    trackTitle: 'ऑर्डर ट्रॅकिंग',
    donationsTitle: 'अतिरिक्त अन्नदान',
  },
  bn: {
    brandName: 'কিষাণ ডাইরেক্ট',
    navMarket: 'বাজার',
    navTrack: 'অর্ডার ট্র্যাক',
    navPrices: 'বাজার দর',
    navDonations: 'খাদ্য দান',
    navDashboard: 'ড্যাশবোর্ড',
    signIn: 'লগইন',
    heroTitle: 'কৃষকদের কাছ থেকে সরাসরি তাজা ফসল।',
    speakSearch: 'বলে খুঁজুন',
    voiceAssistant: 'ভয়েস সহায়ক',
    addToCart: 'কার্টে যোগ করুন',
    trackTitle: 'অর্ডার ট্র্যাকিং',
    donationsTitle: 'উদ্বৃত্ত খাদ্য দান',
  },
  gu: {
    brandName: 'કિસાન ડાયરેક્ટ',
    navMarket: 'બજાર',
    navTrack: 'ઓર્ડર ટ્રેક',
    navPrices: 'બજાર ભાવ',
    navDonations: 'અન્નદાન',
    navDashboard: 'ડેશબોર્ડ',
    signIn: 'લોગિન',
    heroTitle: 'ખેડૂતો પાસેથી સીધી તાજી ઉપજ.',
    speakSearch: 'બોલીને શોધો',
    voiceAssistant: 'વોઇસ સહાયક',
    addToCart: 'કાર્ટમાં ઉમેરો',
    trackTitle: 'ઓર્ડર ટ્રેકિંગ',
    donationsTitle: 'વધારાનું અન્નદાન',
  },
  pa: {
    brandName: 'ਕਿਸਾਨ ਡਾਇਰੈਕਟ',
    navMarket: 'ਮੰਡੀ',
    navTrack: 'ਆਰਡਰ ਟਰੈਕ',
    navPrices: 'ਮੰਡੀ ਭਾਅ',
    navDonations: 'ਭੋਜਨ ਦਾਨ',
    navDashboard: 'ਡੈਸ਼ਬੋਰਡ',
    signIn: 'ਲਾਗ ਇਨ',
    heroTitle: 'ਕਿਸਾਨਾਂ ਤੋਂ ਸਿੱਧੀ ਤਾਜ਼ੀ ਫ਼ਸਲ।',
    speakSearch: 'ਬੋਲ ਕੇ ਖੋਜੋ',
    voiceAssistant: 'ਵੌਇਸ ਸਹਾਇਕ',
    addToCart: 'ਕਾਰਟ ਵਿੱਚ ਪਾਓ',
    trackTitle: 'ਆਰਡਰ ਟਰੈਕਿੰਗ',
    donationsTitle: 'ਵਾਧੂ ਭੋਜਨ ਦਾਨ',
  },
  or: {
    brandName: 'କିସାନ ଡାଇରେକ୍ଟ',
    navMarket: 'ବଜାର',
    navTrack: 'ଅର୍ଡର ଟ୍ରାକ୍',
    navPrices: 'ବଜାର ଦର',
    navDonations: 'ଖାଦ୍ୟ ଦାନ',
    navDashboard: 'ଡ୍ୟାସବୋର୍ଡ',
    signIn: 'ଲଗଇନ୍',
    heroTitle: 'ଚାଷୀଙ୍କ ଠାରୁ ସିଧାସଳଖ ସତେଜ ଫସଲ।',
    speakSearch: 'କହି ଖୋଜନ୍ତୁ',
    voiceAssistant: 'ଭଏସ୍ ସହାୟକ',
    addToCart: 'କାର୍ଟରେ ଯୋଡନ୍ତୁ',
    trackTitle: 'ଅର୍ଡର ଟ୍ରାକିଂ',
    donationsTitle: 'ବଳକା ଖାଦ୍ୟ ଦାନ',
  },
};

export function t(lang: LanguageCode, key: TranslationKey): string {
  return TRANSLATIONS[lang]?.[key] || EN[key];
}
