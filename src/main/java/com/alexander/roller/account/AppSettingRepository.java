package com.alexander.roller.account;

import org.springframework.data.jpa.repository.JpaRepository;

/** The id of an app setting is its name, so findById("scoring") reads one. */
public interface AppSettingRepository extends JpaRepository<AppSetting, String> {}
