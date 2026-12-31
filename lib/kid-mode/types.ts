export type KidChild = {
  id: string;
  nickname: string;
  avatarKey: string;
  points: number;
};

export type KidMission = {
  id: string;
  title: string;
  points: number;
  childId: string;
  status: "assigned" | "pending_approval" | "redo_requested" | "approved";
};

export type KidHouseholdState = {
  householdId: string;
  deviceId: string;
  children: KidChild[];
  missions: KidMission[];
  householdPoints: number;
};
