// Leadership member data. To be replaced with admin-editable DB module post-Tier-4.
// For now, this is the v1 launch source of truth.

const PHOTO_FALLBACK = "/images/placeholders/person.jpg";

export const PSF_BOARD = {
  chairperson: {
    name: "François TWAGIRUMUKIZA",
    position: "Chairperson",
    photo: PHOTO_FALLBACK,
    bio: null,
  },
  ceo: {
    name: "Amin MIRAMAGO",
    position: "Chief Executive Officer (CEO)",
    photo: PHOTO_FALLBACK,
    bio: null,
  },
  viceChairs: [
    {
      name: "Jean Claude UWIZEYEMUNGU",
      position: "1st Vice Chairperson",
      photo: PHOTO_FALLBACK,
    },
    {
      name: "Ms MUKASAHAHA KAMANZI Diane",
      position: "2nd Vice Chairperson",
      photo: PHOTO_FALLBACK,
    },
  ],
  clusterChairs: [
    {
      name: "Christian IRAKOZE",
      position: "Chairperson, Agriculture Cluster",
      photo: PHOTO_FALLBACK,
    },
    {
      name: "Faustin NIYIBISHOBORA K.",
      position: "Chairperson, Trade Cluster",
      photo: PHOTO_FALLBACK,
    },
    {
      name: "Therese SEKAMANA",
      position: "Chairperson, Specialized Cluster",
      photo: PHOTO_FALLBACK,
    },
    {
      name: "NDAGIJIMANA Christian",
      position: "Chairperson, Service Cluster",
      photo: PHOTO_FALLBACK,
    },
    {
      name: "Josiane USANASE S.",
      position: "Chairperson, Industry Cluster",
      photo: PHOTO_FALLBACK,
    },
  ],
  experts: [
    {
      name: "Faustin MBUNDU",
      position: "Board Member (Expert)",
      photo: PHOTO_FALLBACK,
    },
  ],
};

export const PSF_MANAGEMENT = [
  {
    name: "Amin MIRAMAGO",
    position: "Chief Executive Officer",
    photo: PHOTO_FALLBACK,
  },
  // Add Deputy CEO, Executive Director BRC/PSF, Executive Director IBI/PSF,
  // Director of Finance, Director of HR, Director of Internal Audit,
  // Director of Operations, Director of Policy Analysis, Director of SPIU,
  // Director of Trade and Business Development as Comms team provides photos + names.
];

export const PSF_STAFF = [
  // Heads of: Agriculture and Livestock Cluster, Industry Cluster, Communications and
  // Marketing, Membership and Golden Circle Coordination, Information Technology, etc.
  // Will be sourced from psf_accounts staff via admin module post-Tier-4 launch.
];
