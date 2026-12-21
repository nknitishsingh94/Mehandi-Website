export const SITE_DATA = {
  name: "Mohit",
  phone: "+91 96964 28662",
  email: "nknitishsingh94@gmail.com",
  location: "Fazilnagar, Kushinagar, India",
  socials: {
    instagram: "mohitt8167",
    facebook: "#",
    twitter: "#"
  },
  hero: {
    title: "Timeless Art by Mohit",
    highlight: "Mohit",
    description: "Experience the exquisite beauty of traditional and modern Mehandi designs by Mohit. Crafted with passion, precision, and natural organic mehandi for your wedding, festivals, and celebrations."
  },
  services: [
    {
      title: "Bridal Mehandi",
      desc: "Exquisite, full-hand and feet intricate designs for your most special day.",
      icon: "Heart"
    },
    {
      title: "Arabic Designs",
      desc: "Contemporary and bold patterns that blend tradition with modern aesthetics.",
      icon: "Sparkles"
    },
    {
      title: "Engagement & Party",
      desc: "Elegant and minimalistic designs perfect for guests and celebrations.",
      icon: "Star"
    }
  ],
  gallery: [
    { src: "/gallery1.png", title: "Bridal Mehandi" },
    { src: "/gallery2.png", title: "Arabic Pattern" },
    { src: "/mehandi_hero.png", title: "Floral Design" },
    { src: "/gallery1.png", title: "Full Arm Art" },
    { src: "/gallery2.png", title: "Hand Jewelry Style" },
    { src: "/mehandi_hero.png", title: "Traditional Royal" }
  ],
  about: {
    title: "About Mohit",
    subtitle: "Crafting Beauty Since 2023",
    paragraphs: [
      "Welcome to Mohit, where we transform traditional mehandi application into a professional art form. Our journey started with a simple passion for intricate patterns and has evolved into a full-service bridal destination.",
      "We use 100% organic, hand-mixed mehandi to ensure the safest and darkest stain possible. Each design is custom-crafted to reflect the personality and heritage of our clients, making every occasion truly unforgettable."
    ],
    stats: [
      { label: "Happy Brides", value: "500+" },
      { label: "Years Experience", value: "3+" },
      { label: "Organic Mehandi", value: "100%" }
    ]
  },
  advancePayment: {
    upiId: import.meta.env.VITE_UPI_ID || "",
    payeeName: "Mohit Mehandi",
    packages: [
      {
        id: "bridal-1k",
        name: "Bridal Advance Booking",
        badge: "Bridal Special",
        advanceAmount: 1000,
        advanceDisplay: "₹1,000",
        peopleCount: 1,
        summary: "Lock your wedding Mehandi date with a ₹1,000 advance booking.",
        highlights: [
          "Priority wedding date confirmation",
          "Full-hand & feet intricate bridal mehandi",
          "100% organic hand-mixed dark-stain henna",
          "₹1,000 advance adjusted in final bridal bill"
        ]
      },
      {
        id: "combo-2k",
        name: "5-Person Combo Booking",
        badge: "Combo • 5 People",
        advanceAmount: 2000,
        advanceDisplay: "₹2,000",
        peopleCount: 5,
        summary: "Book Mehandi for 5 people together with a ₹2,000 advance booking.",
        highlights: [
          "Covers 5 people in one group booking",
          "Custom Bridal, Arabic, Floral & festive styles",
          "Ideal for family, sisters & bridesmaids",
          "₹2,000 advance adjusted in final combo bill"
        ]
      }
    ]
  }
};
