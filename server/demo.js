'use strict';
/**
 * Fixed sample results used in DEMO MODE (no API key configured).
 * These are NOT real analyses of the uploaded image.
 */

function demoPrescription(lang) {
  const bn = lang !== 'en';
  return {
    is_prescription: true,
    doctor: {
      name: bn ? 'ডা. নমুনা চিকিৎসক (ডেমো)' : 'Dr. Sample Physician (demo)',
      qualification: 'MBBS',
      chamber: bn ? 'নমুনা চেম্বার, ঢাকা' : 'Sample Chamber, Dhaka'
    },
    date: '15/12/2026',
    patient: { name: bn ? 'নমুনা রোগী' : 'Sample Patient', age: '35', sex: bn ? 'পুরুষ' : 'Male' },
    medicines: [
      {
        name: 'Napa',
        generic: 'paracetamol',
        strength: '500 mg',
        form: 'tablet',
        frequency: '1+1+1',
        meal_timing: 'after',
        duration: bn ? '৫ দিন' : '5 days',
        instructions: bn ? 'জ্বর বা ব্যথা থাকলে' : 'If fever or pain',
        confidence: 'high',
        readable: true
      },
      {
        name: 'Seclo',
        generic: 'omeprazole',
        strength: '20 mg',
        form: 'capsule',
        frequency: '1+0+1',
        meal_timing: 'before',
        duration: bn ? '১৪ দিন' : '14 days',
        instructions: '',
        confidence: 'high',
        readable: true
      },
      {
        name: 'Fexo',
        generic: 'fexofenadine',
        strength: '120 mg',
        form: 'tablet',
        frequency: '0+0+1',
        meal_timing: 'unspecified',
        duration: bn ? '৭ দিন' : '7 days',
        instructions: '',
        confidence: 'medium',
        readable: true
      },
      {
        name: null,
        generic: null,
        strength: null,
        form: null,
        frequency: '1+0+1',
        meal_timing: 'unspecified',
        duration: null,
        instructions: '',
        confidence: 'low',
        readable: false
      }
    ],
    other_advice: bn
      ? ['প্রচুর পানি পান করুন', '৭ দিন পর ফলো-আপে আসুন']
      : ['Drink plenty of water', 'Come back for a follow-up after 7 days'],
    unreadable_notes: bn
      ? ['চতুর্থ ওষুধের নাম হাতের লেখায় অস্পষ্ট ছিল']
      : ['The fourth medicine name was not legible in the handwriting'],
    overall_confidence: 'medium'
  };
}

function demoSkin(lang) {
  const bn = lang !== 'en';
  return {
    is_skin_photo: true,
    image_quality: 'good',
    image_quality_note: '',
    possible_conditions: [
      {
        name: bn ? 'একজিমা (অ্যাটোপিক ডার্মাটাইটিস)' : 'Eczema (atopic dermatitis)',
        name_en: 'Eczema (atopic dermatitis)',
        confidence: 'medium',
        description: bn
          ? 'শুষ্ক, চুলকানিযুক্ত ও লালচে ত্বকের একটি সাধারণ অবস্থা। এটি আসতে-যেতে পারে এবং অ্যালার্জি বা শুষ্ক আবহাওয়ায় বাড়তে পারে। (এটি ডেমো নমুনা ফলাফল)'
          : 'A common condition causing dry, itchy, red skin that can come and go and flare with allergens or dry weather. (This is a demo sample result)'
      },
      {
        name: bn ? 'ছত্রাক সংক্রমণ (দাদ)' : 'Fungal skin infection (ringworm)',
        name_en: 'Fungal skin infection (ringworm)',
        confidence: 'low',
        description: bn
          ? 'গোল বা চাকার মতো চুলকানিযুক্ত দাগ হিসেবে দেখা দিতে পারে। আর্দ্র ও ঘর্মাক্ত জায়গায় বেশি হয়।'
          : 'Can appear as round, itchy, ring-like patches, more common in warm, moist areas.'
      }
    ],
    care_tips: bn
      ? [
          'আক্রান্ত জায়গা পরিষ্কার ও শুকনো রাখুন',
          'গোসলের পর ময়েশ্চারাইজার ব্যবহার করুন',
          'চুলকাবেন না; নখ ছোট রাখুন',
          'সুগন্ধিযুক্ত সাবান বা কড়া কেমিক্যাল এড়িয়ে চলুন'
        ]
      : [
          'Keep the area clean and dry',
          'Use a moisturiser after bathing',
          'Avoid scratching; keep nails short',
          'Avoid perfumed soaps and harsh chemicals'
        ],
    avoid: bn
      ? ['নিজে থেকে স্টেরয়েড ক্রিম লাগাবেন না']
      : ['Do not apply steroid creams on your own'],
    red_flags: [],
    see_doctor_urgency: 'routine',
    see_doctor_note: bn
      ? '২ সপ্তাহের মধ্যে উন্নতি না হলে বা ছড়িয়ে পড়লে চর্মরোগ বিশেষজ্ঞকে দেখান।'
      : 'See a dermatologist if it does not improve within 2 weeks or if it spreads.'
  };
}

module.exports = { demoPrescription, demoSkin };
