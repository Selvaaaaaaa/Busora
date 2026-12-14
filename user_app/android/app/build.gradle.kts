plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

val releaseStoreFile = providers.environmentVariable("BUSORA_ANDROID_KEYSTORE").orNull
val releaseStorePassword = providers.environmentVariable("BUSORA_ANDROID_STORE_PASSWORD").orNull
val releaseKeyAlias = providers.environmentVariable("BUSORA_ANDROID_KEY_ALIAS").orNull
val releaseKeyPassword = providers.environmentVariable("BUSORA_ANDROID_KEY_PASSWORD").orNull
val signingValues = listOf(releaseStoreFile, releaseStorePassword, releaseKeyAlias, releaseKeyPassword)
val hasReleaseSigning = signingValues.any { !it.isNullOrBlank() }
if (hasReleaseSigning) {
    require(signingValues.all { !it.isNullOrBlank() }) {
        "Set all four BUSORA_ANDROID signing environment variables."
    }
}

android {
    if (hasReleaseSigning) {
        signingConfigs.create("busoraRelease") {
            storeFile = file(requireNotNull(releaseStoreFile))
            require(requireNotNull(storeFile).isFile) { "Configured Busora keystore file does not exist." }
            storePassword = releaseStorePassword
            keyAlias = releaseKeyAlias
            keyPassword = releaseKeyPassword
        }
    }

    namespace = "com.example.flutter_app"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_17.toString()
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.example.flutter_app"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName(if (hasReleaseSigning) "busoraRelease" else "debug")
        }
    }
}

flutter {
    source = "../.."
}
