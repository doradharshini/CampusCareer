package com.campuscareer;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling // runs @Scheduled jobs, such as expiring old referral requests
public class CampuscareerBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(CampuscareerBackendApplication.class, args);
	}

}
