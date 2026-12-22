import { Check, Copy, Download, EllipsisVertical, Menu, PanelTop, Share, SquarePlus } from 'lucide-react'

/** How to install by hand, for the browser in use. Only needed where there is no install prompt. */
export function installGuide({ userAgent: ua, maxTouchPoints } = navigator) {
  // iPads report themselves as Macs, but Macs have no touch screen
  const ios = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && maxTouchPoints > 1)
  if (ios) {
    return {
      where: 'On iPhone and iPad',
      steps: [
        [Share, 'Tap the Share button', "It's in your browser's toolbar, or inside its ••• menu."],
        [SquarePlus, 'Choose Add to Home Screen', 'Scroll down the list if you don’t see it.'],
        [Check, 'Tap Add', 'Saafy appears on your Home Screen.'],
      ],
    }
  }
  if (/android/i.test(ua)) {
    return {
      where: 'On Android',
      steps: [
        [EllipsisVertical, 'Open the browser menu', 'Usually the three dots or lines at the edge of the screen.'],
        [SquarePlus, 'Choose Install app or Add to Home screen', 'The name depends on your browser.'],
        [Check, 'Confirm', 'Saafy appears with your other apps.'],
      ],
    }
  }
  if (/firefox/i.test(ua)) {
    return {
      where: 'Firefox has limited support for installing web apps',
      steps: [
        [Copy, 'Copy the link to Saafy', 'Use the button below.'],
        [PanelTop, 'Open it in Chrome or Edge', 'Then press Install app again.'],
      ],
      copyLink: true,
    }
  }
  if (/edg\//i.test(ua)) {
    return {
      where: 'In Microsoft Edge',
      steps: [
        [Menu, 'Open the ••• menu', 'At the top right of the window.'],
        [PanelTop, 'Go to Apps', 'It may be inside More tools.'],
        [Download, 'Choose Install Saafy', 'It may say Install this site as an app.'],
      ],
    }
  }
  if (/safari/i.test(ua) && !/chrome|chromium/i.test(ua)) {
    return {
      where: 'In Safari on Mac',
      steps: [
        [Menu, 'Open the File menu', 'In the menu bar at the top of the screen.'],
        [PanelTop, 'Choose Add to Dock', 'Needs macOS Sonoma or later.'],
        [Check, 'Click Add', 'Saafy appears in your Dock.'],
      ],
    }
  }
  return {
    where: 'In Chrome',
    steps: [
      [EllipsisVertical, 'Open the ⋮ menu', 'At the top right of the window.'],
      [PanelTop, 'Go to Cast, save and share', 'In other browsers, look for Apps or Install.'],
      [Download, 'Choose Install page as app', 'If it says Open in Saafy, it is already installed.'],
    ],
  }
}
