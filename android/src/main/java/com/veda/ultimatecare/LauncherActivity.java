package com.veda.ultimatecare;

import androidx.browser.customtabs.CustomTabsCallback;

/** Opens the live site full screen in the phone's own browser, so sign-in, voice and offline work as they do on the web. */
public class LauncherActivity extends com.google.androidbrowserhelper.trusted.LauncherActivity {

    /** Google's default callback crashes the app when the site cannot be reached. A plain one leaves the browser's "try again" page up. */
    @Override
    protected CustomTabsCallback getCustomTabsCallback() {
        return new CustomTabsCallback();
    }
}
