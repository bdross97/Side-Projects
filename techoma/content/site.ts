// Single source of truth for all site copy, links, and specs.
// Edit this file to update text anywhere on the site.

export const site = {
  name: "The TECHOMA",
  wordmark: "TECHOMA",
  tagline: "Four-wheel-drive guerrilla sound.",

  // Toyota paint code 4V6 ("Quicksand" sandstone/beige) — the truck's actual
  // color, used as the one deliberate accent, exclusively on the ConeMark motif.
  truckColor: "#C6B296",

  missionHeading: "No venue required.",

  mission:
    "The TECHOMA is a lifted 4x4 sound rig built to roam. It fits in a parking space, climbs to the trailhead, and slips down any alley.",

  // Top-left micro-label on the home hero.
  heroSignalLabel: "ROAMING · 001",

  // Current status, shown in the footer as "STATUS: {status}".
  status: "ROAMING",

  // Shown wherever an events list has nothing to show.
  emptyStateMessage: "No stops on the map yet. Stay close.",

  // Shown after a successful booking form submission.
  bookingSuccess: {
    title: "Message received.",
    subtitle: "The TECHOMA will be in touch.",
  },

  // While false, /book shows the pending message below instead of the
  // general booking form. Guest DJ applications live on their own page
  // (/play) and stay open regardless. Flip to true to bring booking back.
  bookingOpen: false,
  bookingPendingMessage: "Booking available soon.",
  bookingPendingSubtitle:
    "The TECHOMA is lining up the next season. Reach out directly in the meantime.",

  // Shown after a successful DJ application submission on /play.
  djApplicationSuccess: {
    title: "Application received.",
    subtitle: "The TECHOMA crew will review your mix.",
  },

  // Intro line on /play, above the DJ application form.
  playIntro:
    "Guest sets are open. Send your socials, a sample mix, and the genres you play — the crew reviews every submission.",

  description: [
    "The TECHOMA is a mobile sound rig built on a 2019 Toyota Tacoma 4x4 with a Dometic Pro Bed Rack Kit. A Slimline II rack carries the tops, the decks sit on top of the rack, and an 18-inch sub rides on the ground. The DJ works from the open tailgate, facing the crowd. It sets up in minutes and packs down just as fast.",
    "It runs two ways. Off grid, an onboard battery system powers the full rig quietly with no generator. Where power is available, it plugs straight in and runs as long as the night does.",
    "It's built for range. Upgraded suspension and bigger tires take it down dirt roads, up canyon pull-offs, and out to open desert. Its compact frame lets it slide into a parking lot, a side street, or a gap between buildings and turn it into a dance floor.",
    "The TECHOMA hosts its own pop-up events and is available for block parties, outdoor gatherings, private bookings, and guest DJs.",
  ],

  nav: [
    { label: "Home", href: "/" },
    { label: "The Rig", href: "/the-rig" },
    { label: "Roster", href: "/roster" },
    { label: "Pricing", href: "/pricing" },
    { label: "FAQ", href: "/faq" },
    { label: "Team", href: "/team" },
    { label: "Events", href: "/events" },
    { label: "Gallery", href: "/gallery" },
    { label: "Play The TECHOMA", href: "/play" },
    // "Book" is hidden from nav while bookingOpen is false. Restore
    // { label: "Book", href: "/book" } here when booking reopens.
  ],

  social: {
    instagram: "https://www.instagram.com/the_techoma/",
    youtube: "https://www.youtube.com/@THE_TECHOMA",
    email: "info@thetechoma.com",
  },

  // Playlist embedded on the homepage, near the waveform divider.
  spotifyPlaylistUrl: "https://open.spotify.com/playlist/1dszTLIkcl5sTuLi2T4gnS",

  // Debut recap video, embedded on the homepage between the mission
  // statement and the Territory section.
  debutRecapVideoUrl: "https://youtu.be/n-uXNb_VkpQ?si=d4PuLGDhB9KLbgWp",

  marquee:
    "MELODIC HOUSE · MELODIC TECHNO · TECH HOUSE · HOUSE · TECHNO · PROGRESSIVE · DEEP HOUSE · AFRO HOUSE · ORGANIC HOUSE · PEAK TIME TECHNO · BASS HOUSE · MINIMAL ·",

  useCases: [
    {
      slug: "remote-outdoor",
      label: "Off Road",
      index: "001",
      summary:
        "Dirt roads, trailheads, canyon pull-offs, and desert flats. If four wheels can get there, so can the sound.",
      image: {
        src: "/images/rig-color-washed.jpg",
        alt: "The TECHOMA, lifted and rack-loaded, parked above the city",
        aspect: "3/2",
      },
    },
    {
      slug: "urban-popups",
      label: "Street Level",
      index: "002",
      summary:
        "A parking stall, a back alley, an empty lot. Pull in, set up, and turn dead space into a dance floor.",
      image: {
        src: "/images/rig-side-profile.jpg",
        alt: "The TECHOMA, side profile, parked street-level",
        aspect: "3/2",
      },
    },
    {
      slug: "private-events",
      label: "Private",
      index: "003",
      summary:
        "Backyards, afterparties, and any night that deserves more than a speaker on a table.",
      image: {
        src: "/images/gallery-debut-truck.jpg",
        alt: "The TECHOMA, parked and lit up for a night event",
        aspect: "10/9",
      },
    },
  ],

  specs: [
    { label: "Tops", value: "2x Thump12A, 12\" powered speakers" },
    { label: "Sub", value: "1x Sound Town METIS, 18\" powered subwoofer" },
    { label: "Decks", value: "On top of the Slimline II rack" },
    { label: "Power", value: "Shore Power or Onboard Battery Power" },
    { label: "Setup Time", value: "20 minutes" },
    {
      label: "Footprint",
      value: "~21 ft deployed (5-ft bed Tacoma + tailgate down + 18\" sub at the grille)",
    },
    { label: "Width", value: "~6.3 ft with mirrors (2019 Tacoma Double Cab)" },
  ],

  eventTypes: [
    "Remote Outdoor",
    "Urban Pop-Up",
    "Private Event",
    "Other",
  ] as const,

  powerOptions: ["Yes", "No", "Not sure"] as const,

  formspreeId: process.env.NEXT_PUBLIC_FORMSPREE_ID ?? "",

  seo: {
    titleDefault: "The TECHOMA — Mobile Sound Rig, Salt Lake City",
    titleTemplate: "%s — The TECHOMA",
    descriptionDefault:
      "Four-wheel-drive guerrilla sound. A lifted 4x4 sound rig built to roam. Salt Lake City.",
    siteUrl: "SITE_URL_HERE",
    ogImage: "/og-image.png",
  },
} as const;

export type UseCase = (typeof site.useCases)[number];
export type EventType = (typeof site.eventTypes)[number];
export type PowerOption = (typeof site.powerOptions)[number];
