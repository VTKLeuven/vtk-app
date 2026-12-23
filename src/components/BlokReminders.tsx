import { DAY_AT_MAX, DAY_AT_MIN, updateBlokReminders, useBlokReminders } from '../blokReminders';
import { t } from '../i18n';
import { alertNotificationsDenied, allowLocalNotifications } from '../localNotifications';
import { SettingGroup, SettingSwitch, SettingTime } from './SettingRow';

/** De twee meldingen uit je blokkalender, onder Meldingen (`src/blokReminders.ts`). */
export function BlokReminders() {
  const settings = useBlokReminders();
  const toggle = async (key: 'exam' | 'day' | 'always', next: boolean) => {
    if (next && !(await allowLocalNotifications())) return alertNotificationsDenied();
    updateBlokReminders({ [key]: next });
  };
  return (
    <SettingGroup title={t('Blokkalender', 'Exam calendar')}>
      <SettingSwitch
        label={t('Morgen examen', 'Exam tomorrow')}
        hint={t('De avond voor een examen, om 20:00.', 'The evening before an exam, at 20:00.')}
        value={settings.exam}
        onChange={(next) => void toggle('exam', next)}
      />
      <SettingSwitch
        label={t('Wat je vandaag wil doen', 'What you want to do today')}
        hint={t("'s Ochtends, op een dag waarvoor je iets plande.", 'In the morning, on a day you planned something for.')}
        value={settings.day}
        onChange={(next) => void toggle('day', next)}
      />
      {settings.day ? (
        <SettingTime label={t('Hoe laat', 'What time')} value={settings.dayAt} min={DAY_AT_MIN} max={DAY_AT_MAX} onChange={(dayAt) => updateBlokReminders({ dayAt })} />
      ) : null}
      {settings.day ? (
        <SettingSwitch
          label={t('Ook zonder planning', 'Also without a plan')}
          hint={t(
            'Elke dag in de vijf weken voor een examen, om te beginnen. Niet op je vrije dagen, en niet als je die dag al bezig was.',
            'Every day in the five weeks before an exam, to get started. Not on your days off, and not if you already studied that day.',
          )}
          value={settings.always}
          onChange={(next) => void toggle('always', next)}
        />
      ) : null}
    </SettingGroup>
  );
}
