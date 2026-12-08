// Dashboard layout. Content only: the site's theme/layout live in code and cannot be changed from here.
const CATS = [
  ["news", "News"], ["entertainment", "Entertainment"], ["technology", "Technology"],
  ["sports", "Sports"], ["lifestyle", "Lifestyle"], ["community", "Community"],
];

export const structure = (S) =>
  S.list().title("Viral Son").items([
    S.listItem().title("Homepage: Trending & Featured").id("siteSettings")
      .child(S.document().schemaType("siteSettings").documentId("siteSettings").title("Homepage settings")),
    S.divider(),
    S.listItem().title("Posts").child(
      S.list().title("Posts").items([
        S.listItem().title("Needs review (AI drafts)").child(S.documentList().title("AI drafts").filter('_type=="post" && aiGenerated==true && _id in path("drafts.**")')),
        S.listItem().title("All posts").child(S.documentTypeList("post").title("All posts")),
        S.divider(),
        ...CATS.map(([id, title]) => S.listItem().title(title).child(S.documentList().title(title).filter('_type=="post" && category==$c').params({ c: id }))),
      ])),
    S.documentTypeListItem("author").title("Authors"),
    S.divider(),
    S.documentTypeListItem("newsletterDigest").title("Newsletter digests"),
    S.listItem().title("Inbox").child(
      S.list().title("Inbox").items([
        S.documentTypeListItem("contactMessage").title("Contact messages"),
        S.documentTypeListItem("newsletterSignup").title("Newsletter signups"),
      ])),
    S.documentTypeListItem("aiReport").title("AI reports (daily & weekly)"),
  ]);
