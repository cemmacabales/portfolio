import CentientOwl from '../assets/centient-owl.webp'

// Shared by the home (portfolio.js) and the blog's Centient post, and listed
// in the build's `shared` chunk like deni.js, so a blog page never downloads
// the home's tiles to get the owl.
export const centientOwl = CentientOwl

// The post that tells how Centient's payouts were rebuilt for the first grant.
export const centientStory = '/blog/centient/'
