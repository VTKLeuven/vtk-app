import { updateBlokReminders, useBlokReminders, type BlokReminderSettings } from '../blokReminders';
import { t } from '../i18n';
import { allowLocalNotifications } from '../localNotifications';
import { alertNotificationsOff } from '../notificationsOff';
import { SettingGroup, SettingSwitch } from './SettingRow';

/** De twee meldingen uit je blokkalender, onder Meldingen (`src/blokReminders.ts`). */
export function BlokReminders() {
  const settings = useBlokReminders();
  const toggle = async (key: keyof BlokReminderSettings, next: boolean) => {
    if (next && !(await allowLocalNotifications())) return alertNotificationsOff();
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
        hint={t('Om 8:30, op een dag waarvoor je iets plande.', 'At 8:30, on a day you planned something for.')}
        value={settings.day}
        onChange={(next) => void toggle('day', next)}
      />
    </SettingGroup>
  );
}
