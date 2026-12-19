import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isLoginDoneUrl, loginUrl } from '../src/auth/session';
import { HeadButton, useStatusBar } from '../src/components/PageHead';
import { Button, Card } from '../src/components/ui';
import { WebFlow } from '../src/components/WebFlow';
import { DEMO_EMAIL, isDemoLogin, startDemoSession } from '../src/demo/demo';
import { t } from '../src/i18n';
import { useKeyboardInset } from '../src/keyboard';
import { useApp } from '../src/state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../src/theme/tokens';

/**
 * Inloggen: KU Leuven-SSO of een VTK-account via de weblogin, of het
 * geisoleerde demo-account (`demo@vtk.be` / `demo`) rechtstreeks hier.
 *
 * Echte VTK-sessies blijven via `WebFlow` lopen, zodat het better-auth
 * sessiecookie rechtstreeks in de cookie-opslag van het toestel belandt en
 * `fetch` die deelt. Het demo-account loopt volledig in een lokale zandbak
 * zonder externe SSO, 2FA of effect op echte leden.
 */
export default function LoginScreen() {
  const router = useRouter();
  const { refresh } = useApp();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardInset();
  useStatusBar('dark');

  const [mode, setMode] = useState<'choice' | 'web-kul' | 'web-email'>('choice');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'invalid' | 'use-web' | null>(null);

  // Op het web: gewoon naar de weblogin, en daarna terug naar waar je was. Het
  // sessiecookie hoort bij `.vtk.be` en geldt dus meteen ook op app.vtk.be.
  const startLogin = (next: 'web-kul' | 'web-email') => {
    if (Platform.OS === 'web') {
      window.location.assign(loginUrl({ passwordFirst: next === 'web-email', next: `${window.location.origin}/` }));
      return;
    }
    setMode(next);
  };

  if (mode === 'web-kul' || mode === 'web-email') {
    return (
      <WebFlow
        url={loginUrl({ passwordFirst: mode === 'web-email' })}
        title={t('Inloggen', 'Log in')}
        isDone={isLoginDoneUrl}
        onClose={() => setMode('choice')}
        onDone={() => {
          void refresh();
          router.back();
        }}
      />
    );
  }

  const submitEmailLogin = async () => {
    const trimmed = email.trim();
    if (!trimmed || !password) {
      setError('invalid');
      return;
    }
    if (isDemoLogin(trimmed, password)) {
      setError(null);
      setBusy(true);
      try {
        startDemoSession();
        await refresh();
        router.back();
      } finally {
        setBusy(false);
      }
      return;
    }
    setError(trimmed.toLowerCase() === DEMO_EMAIL ? 'invalid' : 'use-web');
  };

  return (
    <View style={styles.root}>
      <View style={[styles.bar, { paddingTop: insets.top + SPACING.sm }]}>
        <Text style={styles.title}>{t('Inloggen', 'Log in')}</Text>
        <HeadButton accessibilityLabel={t('Sluiten', 'Close')} onPress={() => router.back()}>
          <X color={COLORS.ink} size={21} />
        </HeadButton>
      </View>

      <ScrollView
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, keyboard) + SPACING.xxl },
        ]}
      >
        <Card>
          <Text style={styles.cardTitle}>{t('KU Leuven of VTK-account', 'KU Leuven or VTK account')}</Text>
          <Text style={styles.body}>
            {t(
              'Studenten aan de KU Leuven loggen in via KU Leuven. Alumni en externe leden kiezen voor wachtwoord op vtk.be.',
              'KU Leuven students sign in with KU Leuven. Alumni and external members can sign in with password on vtk.be.',
            )}
          </Text>
          <Button
            label={t('Inloggen met KU Leuven', 'Log in with KU Leuven')}
            onPress={() => startLogin('web-kul')}
          />
          <Button
            label={t('Inloggen met wachtwoord op vtk.be', 'Log in with password on vtk.be')}
            variant="ghost"
            onPress={() => startLogin('web-email')}
          />
        </Card>

        <Card>
          <Text style={styles.cardTitle}>{t('Demo-account', 'Demo account')}</Text>
          <Text style={styles.body}>
            {t(
              'Test de app in een aparte zandbak zonder KU Leuven-account.',
              'Try the app in an isolated sandbox without a KU Leuven account.',
            )}
          </Text>

          <View style={styles.field}>
            <Text style={styles.label}>{t('E-mailadres', 'Email address')}</Text>
            <TextInput
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (error) setError(null);
              }}
              placeholder={DEMO_EMAIL}
              placeholderTextColor={COLORS.muted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              returnKeyType="next"
              accessibilityLabel={t('E-mailadres', 'Email address')}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('Wachtwoord', 'Password')}</Text>
            <TextInput
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (error) setError(null);
              }}
              placeholder={t('Wachtwoord', 'Password')}
              placeholderTextColor={COLORS.muted}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="password"
              autoComplete="password"
              returnKeyType="done"
              onSubmitEditing={() => void submitEmailLogin()}
              accessibilityLabel={t('Wachtwoord', 'Password')}
              style={styles.input}
            />
          </View>

          {error === 'invalid' ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>
                {t(
                  'Onjuist e-mailadres of wachtwoord voor het demo-account.',
                  'Invalid email address or password for the demo account.',
                )}
              </Text>
            </View>
          ) : null}

          {error === 'use-web' ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>
                {t(
                  'Gebruik voor een echt VTK-account de knop "Inloggen met wachtwoord op vtk.be" hierboven.',
                  'For a regular VTK account, use "Log in with password on vtk.be" above.',
                )}
              </Text>
            </View>
          ) : null}

          <Button
            label={t('Inloggen', 'Log in')}
            busy={busy}
            onPress={() => void submitEmailLogin()}
          />
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  flex: { flex: 1 },
  bar: {
    backgroundColor: COLORS.paper,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  title: { fontFamily: FONTS.bold, fontSize: 20, letterSpacing: -0.5, color: COLORS.ink, flexShrink: 1 },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  body: { ...TYPE.body, color: COLORS.body },
  field: { gap: SPACING.xs },
  label: { ...TYPE.small, fontFamily: TYPE.cardTitle.fontFamily, color: COLORS.ink },
  input: {
    minHeight: 48,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.paper,
    paddingHorizontal: SPACING.md,
    fontFamily: FONTS.regular,
    fontSize: 16,
    color: COLORS.ink,
  },
  errorBox: {
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.dangerBg,
    padding: SPACING.md,
  },
  errorText: { ...TYPE.small, color: COLORS.dangerInk },
});
