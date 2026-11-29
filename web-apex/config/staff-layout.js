// How /leadership/staff-members groups people. Change this file to move a team; nothing in the database changes.
// A person goes to the first rule that matches; people matching no rule stay in their own department.
//   departments: department codes from the dashboard (DP01 CEO's Office, DP02 Advocacy, DP03 Operations,
//                DP04 Imanzi Business Institute, DP05 Business Research Centre, DP07 Information Technology …)
//   positionIncludes: words in the position title (lower case)
export const STAFF_LAYOUT = {
  sections: [
    {
      key: "ceo-office",
      title: "Office of the CEO",
      departments: ["DP01", "DP07"],
      teams: [
        { key: "finance", title: "Finance", positionIncludes: ["financ", "accountant", "accounting", "cashier", "treasur"] },
        { key: "it", title: "IT Department", departments: ["DP07"] },
        { key: "ceo-office", title: "CEO's Office", rest: true },
      ],
    },
  ],
  // District managers are hidden until the visitor opens the "Regional and district offices" view;
  // that view shows only the regional managers and the district managers.
  field: {
    title: "Regional and district offices",
    regional: { key: "regional_managers", title: "Regional Managers" },
    district: { key: "district_managers", title: "District Managers" },
  },
};
