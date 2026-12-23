/**
 * Client work and experiments shown under the products and ideas on /portfolio.
 * NOTE(intent): "EU Reform Vision" left this page (it lives on zentala.eu, a personal site);
 * "Game Player Nick Finder" left it because its prototype is offline.
 */
export interface ClientWork {
  title: string
  subtitle: string
  link?: string
  linkTitle?: string
}

export const CLIENT_WORK: readonly ClientWork[] = [
  {
    title: 'Backstage Developer Portals',
    subtitle:
      'I build Backstage internal developer portals for enterprise clients: full-stack plugins, entity processors that catalog non-standard resources, branded themes and custom homepage components. Latest work: AI chatbots with MCP and RAG.',
    link: '/about/capabilities/backstage',
    linkTitle: 'My Backstage capabilities',
  },
  {
    title: 'Real Time Location Systems',
    subtitle:
      'RTLS is indoor GPS over IoT radio: it tracks people, vehicles and assets in real time. At Ubudu, a French IoT startup, I wrote the software and deployed it on-site for businesses worldwide.',
    link: 'https://ubudu.com/',
    linkTitle: 'Ubudu, where I worked',
  },
  {
    title: 'Smart Home',
    subtitle:
      'I designed and built the electrical system of my 50 m² apartment with a smart home and alarm on top: lights, leak sensors, ventilation and heating, automated for comfort and security.',
    link: 'https://idom.zentala.pl/',
    linkTitle: 'Project website',
  },
  {
    title: 'NFC Table',
    subtitle:
      'A retail table that detects the objects placed on it. It records which items people pick up and how long they hold them, so a matching ad can show in real time.',
  },
  {
    title: 'WFH Signalizator',
    subtitle:
      'An IoT device for people who work from home. It shows the rest of the household your status: on a call with camera, speaking, busy or free.',
  },
  {
    title: 'Scrum My Life',
    subtitle:
      'A Vue and Nuxt app that organises private life with scrum, the Eisenhower matrix and the circle of life.',
  },
  {
    title: 'Web Designs',
    subtitle:
      'I started as a technical online marketer: I coded websites, designed graphics, logos and UX, measured results and managed SEO. I still use all of it when I build apps.',
    link: 'https://www.behance.net/zentala',
    linkTitle: 'Web designs on Behance',
  },
  {
    title: 'WiFi-Live.pl and WiFiForum.pl',
    subtitle:
      'From 2005 to 2008, aged 15 to 18, I ran a portal on wireless theory and administered WiFiForum.pl, the biggest Polish wireless community, while WiFi was still new.',
    link: 'https://web.archive.org/web/20080219083253/http://wifi-live.pl/',
    linkTitle: 'WiFi-Live.pl archive from 2008',
  },
]
