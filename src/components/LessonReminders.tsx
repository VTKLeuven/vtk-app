import { updateLessonReminders, useLessonReminders, type LessonReminderSettings } from '../lessonReminders';
import { t } from '../i18n';
import { alertNotificationsDenied, allowLocalNotifications } from '../localNotifications';
import { SettingGroup, SettingSwitch } from './SettingRow';

/** De meldingen uit je lessenrooster en je deadlines, onder Meldingen (`src/lessonReminders.ts`). */
export function LessonReminders() {
  const settings = useLessonReminders();
  const toggle = async (key: keyof LessonReminderSettings, next: boolean) => {
    if (next && !(await allowLocalNotifications())) return alertNotificationsDenied();
    updateLessonReminders({ [key]: next });
  };
  return (
    <SettingGroup title={t('Lessen en deadlines', 'Classes and deadlines')}>
      <SettingSwitch
        label={t('Je eerste les morgen', 'Your first class tomorrow')}
        hint={t('De avond ervoor om 20:00: hoe laat, waar, en tot wanneer je les hebt.', 'The evening before at 20:00: what time, where, and until when you have class.')}
        value={settings.first}
        onChange={(next) => void toggle('first', next)}
      />
      <SettingSwitch
        label={t('Een deadline morgen', 'A deadline tomorrow')}
        hint={t('Ook om 20:00, voor deadlines en verplichte sessies die je zelf in je planning zette.', 'Also at 20:00, for deadlines and mandatory sessions you added to your planning yourself.')}
        value={settings.deadline}
        onChange={(next) => void toggle('deadline', next)}
      />
      <SettingSwitch
        label={t('Een kwartier voor een les', 'Fifteen minutes before a class')}
        hint={t('Niet als je dan nog in een andere les zit, en niet voor lessen die je verborg.', 'Not while you are still in another class, and not for classes you hid.')}
        value={settings.before}
        onChange={(next) => void toggle('before', next)}
      />
    </SettingGroup>
  );
}
