package com.alexander.roller.account;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** One named fact about the whole app: one row of {@code app_setting}. */
@Entity
@Table(name = "app_setting")
public class AppSetting {

    @Id
    @Column(name = "setting_name", length = 60)
    private String name;

    @Column(name = "setting_value", nullable = false, length = 200)
    private String value;

    protected AppSetting() {}

    public AppSetting(String name, String value) {
        this.name = name;
        this.value = value;
    }

    public String getName() { return name; }
    public String getValue() { return value; }
}
