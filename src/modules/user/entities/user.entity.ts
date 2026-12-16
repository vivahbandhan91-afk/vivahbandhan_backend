import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  BeforeInsert,
  BeforeUpdate,
  AfterLoad,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import { UserGender } from '../../../common/enums/user-gender.enum';
import { MaritalStatus } from '../../../common/enums/marital-status.enum';
import { ProfileStatus } from '../../../common/enums/profile-status.enum';

@Entity('users')
@Index(['gender', 'religion', 'caste', 'city'])
@Index(['profession', 'annualIncome'])
export class User {
  @PrimaryColumn({ length: 20 })
  userId: string; // e.g. KU123456

  @Column({ length: 50 })
  first_name: string;

  @Column({ nullable: true, length: 50 })
  last_name: string;

  @Column({ type: 'int', nullable: true })
  age: number;

  @Column({ type: 'date', nullable: true })
  dateOfBirth: Date;

  @Column({ unique: true, length: 20 })
  phone: string;

  @Column()
  @Exclude({ toPlainOnly: true })
  password: string;

  @Column({ unique: true, nullable: true, length: 150 })
  email: string;

  @Column({
    type: 'enum',
    enum: UserGender,
    nullable: true,
  })
  gender: UserGender;

  @Column({ type: 'int', nullable: true })
  height: number; // in cm

  @Column({ nullable: true, length: 50 })
  motherTongue: string;

  @Column({ nullable: true, length: 50 })
  religion: string;

  @Column({ nullable: true, length: 50 })
  caste: string;

  @Column({ nullable: true, length: 50 })
  subCaste: string;

  @Column({ nullable: true, length: 100 })
  horoscope: string;

  @Column({ type: 'simple-json', nullable: true })
  hobbies: string[];

  @Column({ type: 'simple-json', nullable: true })
  interests: string[];

  @Column({ nullable: true, length: 50 })
  foodPreference: string;

  @Column({ nullable: true, length: 50 })
  smokingDrinkingHabit: string;

  @Column({ nullable: true, length: 50 })
  fitnessRoutine: string;

  @Column({ nullable: true, length: 255 })
  facebookLink: string;

  @Column({ nullable: true, length: 255 })
  instagramLink: string;

  @Column({
    type: 'enum',
    enum: MaritalStatus,
    default: MaritalStatus.SINGLE,
  })
  maritalStatus: MaritalStatus;

  @Column({ nullable: true, length: 100 })
  education: string;

  @Column({ nullable: true, length: 150 })
  educationInstitute: string;

  @Column({ nullable: true, length: 100 })
  profession: string;

  @Column({ type: 'bigint', nullable: true })
  annualIncome: number;

  @Column({ default: 'INR', length: 10 })
  incomeCurrency: string;

  @Column({ nullable: true, length: 100 })
  city: string;

  @Column({ nullable: true, length: 100 })
  state: string;

  @Column({ default: 'India', length: 100 })
  country: string;

  @Column({ type: 'text', nullable: true })
  aboutMe: string;

  @Column({ nullable: true, length: 255 })
  profilePhoto: string;

  @Column({ nullable: true, length: 50 })
  handledBy: string;

  @Column({ nullable: true, length: 100 })
  relativeName: string;

  @Column({ nullable: true, length: 50 })
  relation: string;

  @Column({ nullable: true, length: 100 })
  livingWith: string;

  @Column({ default: true })
  isActive: boolean;

  @Column({ nullable: true, length: 10 })
  @Exclude({ toPlainOnly: true })
  loginNonce: string;

  @Column({ type: 'datetime', nullable: true })
  @Exclude({ toPlainOnly: true })
  loginNonceExpiry: Date;


  @Column({ unique: true, nullable: true, length: 20 })
  referralCode: string;

  @Column({ nullable: true, length: 50 })
  referredBy: string;

  @Column({
    type: 'enum',
    enum: ProfileStatus,
    default: ProfileStatus.UNVERIFIED,
  })
  profile_status: ProfileStatus;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  /**
   * Automatically calculate and synchronize age from dateOfBirth
   */
  @BeforeInsert()
  @BeforeUpdate()
  @AfterLoad()
  calculateAge() {
    if (this.dateOfBirth) {
      const birthDate = new Date(this.dateOfBirth);
      if (!isNaN(birthDate.getTime())) {
        const today = new Date();
        let calculatedAge = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        if (
          monthDiff < 0 ||
          (monthDiff === 0 && today.getDate() < birthDate.getDate())
        ) {
          calculatedAge--;
        }
        this.age = calculatedAge;
      }
    }
  }
}
