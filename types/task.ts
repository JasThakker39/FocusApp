export type Task = {
  id: number;
  label: string;
  tagId: number;
  done: boolean;
  scheduledDate?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
};
