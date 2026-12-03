export interface PlanFeatureConfig {
  nameDisplay: string; // 'Short name' | 'Full Name'
  dobDisplay: string; // 'Hide it' | 'dd-mm-yyyy'
  profilePicVerification: string; // 'x' | 'Selfie verified'
  searchAndFilterVisibility: boolean; // Search bar and filters options visibility
  advancedFilters: boolean; // Advanced filters like nearby, prime only, NRI/Elite profile etc.
  contactViewLimit: number; // 0, 75, 350
  interestsTotal: number; // 100, 500, 1200
  dailyInterestLimit: number; // 5, 25, 50
  spotlight: string; // 'x' | 'Enhanced' | 'Gold badge with enhanced + new profiles'
  planValidity: string; // '1 month' | '3 months' | '6 months'
  profilePicsAllowed: number; // 1 | 3
  whoViewedProfileCount: number; // 25 | 50 | 150
  interestReceivedRule: string; // Interest received description
  otherProfileDetailsShow: boolean; // Horoscope, Family tree, Hobbies, Income
  astrologyMatchmaking: boolean; // Astrology matchmaking
  matchmakingCompatibility: string; // 'Yes (only score)' | 'Yes (score with 1:1 mapping)'
  printBioProfile: boolean; // Print the Bio profile (myself and mutual)
  blockAndReportProfile: boolean; // Block and Report profile
  myBioDescription: boolean; // My bio description
  profileDetailsAge: boolean;
  profileDetailsHeight: boolean;
  profileDetailsEducation: boolean;
  profileDetailsCaste: boolean;
  profileDetailsMotherTongue: boolean;
  profileDetailsLocation: boolean;
  profileDetailsEmployment: boolean;
  assistedMarriage: string; // 'x' | 'Available'
  latestBioTemplates: number; // 0 | 5 | 10
  chatsAccess: boolean; // false (-) | true (Open)
  [key: string]: any;
}

export const BASE_PLAN_FEATURE_CONFIG: PlanFeatureConfig = {
  nameDisplay: 'Short name',
  dobDisplay: 'Hide it',
  profilePicVerification: 'x',
  searchAndFilterVisibility: false,
  advancedFilters: false,
  contactViewLimit: 0,
  interestsTotal: 100,
  dailyInterestLimit: 5,
  spotlight: 'x',
  planValidity: '1 month',
  profilePicsAllowed: 1,
  whoViewedProfileCount: 25,
  interestReceivedRule:
    'Count will show (no contact number view)(if he try to contact, then he need to upgrade plan to 299 )',
  otherProfileDetailsShow: false,
  astrologyMatchmaking: false,
  matchmakingCompatibility: 'Yes (only score)',
  printBioProfile: false,
  blockAndReportProfile: false,
  myBioDescription: true,
  profileDetailsAge: true,
  profileDetailsHeight: true,
  profileDetailsEducation: true,
  profileDetailsCaste: true,
  profileDetailsMotherTongue: true,
  profileDetailsLocation: true,
  profileDetailsEmployment: true,
  assistedMarriage: 'x',
  latestBioTemplates: 0,
  chatsAccess: false,
};

export const PREMIUM_PLAN_FEATURE_CONFIG: PlanFeatureConfig = {
  nameDisplay: 'Full Name',
  dobDisplay: 'dd-mm-yyyy',
  profilePicVerification: 'Selfie verified',
  searchAndFilterVisibility: true,
  advancedFilters: false,
  contactViewLimit: 75,
  interestsTotal: 500,
  dailyInterestLimit: 25,
  spotlight: 'Enhanced',
  planValidity: '3 months',
  profilePicsAllowed: 3,
  whoViewedProfileCount: 50,
  interestReceivedRule:
    'count + view that contact {both profile should be premium then only they can contact view possible upto 75 contacts only}',
  otherProfileDetailsShow: true,
  astrologyMatchmaking: true,
  matchmakingCompatibility: 'Yes (score with 1:1 mapping)',
  printBioProfile: true,
  blockAndReportProfile: true,
  myBioDescription: true,
  profileDetailsAge: true,
  profileDetailsHeight: true,
  profileDetailsEducation: true,
  profileDetailsCaste: true,
  profileDetailsMotherTongue: true,
  profileDetailsLocation: true,
  profileDetailsEmployment: true,
  assistedMarriage: 'Available',
  latestBioTemplates: 5,
  chatsAccess: true,
};

export const LUXOR_PLAN_FEATURE_CONFIG: PlanFeatureConfig = {
  nameDisplay: 'Full Name',
  dobDisplay: 'dd-mm-yyyy',
  profilePicVerification: 'Selfie verified',
  searchAndFilterVisibility: true,
  advancedFilters: true,
  contactViewLimit: 350,
  interestsTotal: 1200,
  dailyInterestLimit: 50,
  spotlight: 'Gold badge with enhanced + new profiles',
  planValidity: '6 months',
  profilePicsAllowed: 3,
  whoViewedProfileCount: 150,
  interestReceivedRule:
    'count + view that contact {both profile should be premium then only they can contact view possible upto 75 contacts only}',
  otherProfileDetailsShow: true,
  astrologyMatchmaking: true,
  matchmakingCompatibility: 'Yes (score with 1:1 mapping)',
  printBioProfile: true,
  blockAndReportProfile: true,
  myBioDescription: true,
  profileDetailsAge: true,
  profileDetailsHeight: true,
  profileDetailsEducation: true,
  profileDetailsCaste: true,
  profileDetailsMotherTongue: true,
  profileDetailsLocation: true,
  profileDetailsEmployment: true,
  assistedMarriage: 'Available',
  latestBioTemplates: 10,
  chatsAccess: true,
};
