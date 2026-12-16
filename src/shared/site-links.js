/* The places the page sends people to. Loaded before every script that uses them.
   For a campaign link, add ?pt=…&ct=…&mt=8 to `store`. */
window.DopafitLinks={
  store:'https://apps.apple.com/app/id6825645916',
  support:'/support/',
  email:'mailto:support@dopafit.app',
  terms:'/terms/',
  privacy:'/privacy/',
  go(name){location.href=this[name];}
};
