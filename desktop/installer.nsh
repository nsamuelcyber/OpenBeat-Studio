; Always install for the current user, including upgrades.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "Install OpenBeat Studio"
  !define MUI_WELCOMEPAGE_TEXT "Make music offline on this PC.$\r$\n$\r$\nSetup will install OpenBeat Studio for your Windows account and add shortcuts to the desktop and Start menu.$\r$\n$\r$\nThe instruments, vocal tools and AI model are included. No account or extra downloads are needed.$\r$\n$\r$\nSave any open projects and close the studio before continuing."
  !insertmacro MUI_PAGE_WELCOME
!macroend
