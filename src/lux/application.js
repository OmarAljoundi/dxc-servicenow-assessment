import {navLayoutContext} from '@servicenow/aiux/aiux-components-nav';
import {userContext} from '@servicenow/aiux/aiux-components-core';
import {i18n} from '@servicenow/aiux/aiux-services';
import {AppTheme} from './theme.js';
import {collapseNavOnPhones} from './utils/mobile-nav.js';
import {isLegalTeamMember} from './utils/legal-team.js';

const PLATFORM_HOME = '/aiux/ui/home';

collapseNavOnPhones();

export default {
  appTheme: AppTheme,
  applicationLayout: 'aiux-nav-layout',
  contexts: [userContext],

  setup(ctx) {
    const legalTeam = isLegalTeamMember(userContext.get());
    const items = [
      ...(legalTeam
        ? [
            {
              icon: 'briefcase',
              title: i18n.getMessage('Legal workspace'),
              action: {type: 'navigate', path: '/workspace'}
            }
          ]
        : []),
      {
        icon: 'list',
        title: i18n.getMessage('My requests'),
        action: {type: 'navigate', path: '/my-requests'},
        activePath: '/request'
      },
      {
        icon: 'plus',
        title: i18n.getMessage('New request'),
        action: {type: 'navigate', path: '/new-request'}
      }
    ];

    const activeRoute = ctx.app?.routes?.find(r => r.active);
    const itemsWithActive = items.map(item => ({
      ...item,
      ...(item.action?.path === activeRoute?.route && {active: true})
    }));

    const current = navLayoutContext.get();
    navLayoutContext.set({
      ...current,
      appTitle: i18n.getMessage('Legal Service Portal'),
      headerConfig: {hideToolbar: true},
      features: {
        unifiedExperience: true,
        // Requesters only need this app's own pages, not the platform's
        // global menus (Home, Discussions, Browse).
        menus: false,
        chat: false
      },
      items: itemsWithActive,
      defaultLogoFull: 'servicenow',
      defaultLogoIcon: 'servicenow'
    });
  },

  navigate(navCtx) {
    if (navCtx?.to?.pathname === PLATFORM_HOME || navCtx?.toAppPath === PLATFORM_HOME) {
      return isLegalTeamMember(userContext.get()) ? '/workspace' : '/my-requests';
    }
    navLayoutContext.set({
      ...navLayoutContext.get(),
      headerConfig: {hideToolbar: true}
    });
  },

  teardown() {}
};
